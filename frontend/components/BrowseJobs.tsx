'use client'

import { useState, useEffect, useRef } from 'react';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Grid3x3,
  LayoutGrid,
  MapPin,
  SlidersHorizontal
} from 'lucide-react';

import { Job } from '@/types';
import { JobCard } from './JobCard';
import { JobDetailModal } from './JobDetailModal';
import { FilterPanel, FilterOptions } from './FilterPanel';
import { getJobById, getJobs } from '@/lib/api';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

interface BrowseJobsProps {
  jobs: Job[];
  initialTotalJobs?: number;
  initialTotalPages?: number;
  initialPage?: number;
  onSaveJob: (jobId: string) => void;
  onApplyJob: (job: Job) => boolean;
  savedJobs: Set<string>;
  onNavigateToSaved: () => void;
  isLoggedIn: boolean;
  initialSearch?: string;
  showFilters: boolean;
  onToggleFilters: () => void;
}
export function BrowseJobs({
  jobs: initialJobs,
  initialTotalJobs,
  initialTotalPages,
  initialPage,
  onSaveJob,
  onApplyJob,
  savedJobs,
  initialSearch = '',
  showFilters,
  onToggleFilters
}: BrowseJobsProps) {
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [locationQuery, setLocationQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'masonry'>('grid');
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [filters, setFilters] = useState<FilterOptions>({
    jobTypes: [],
    search: '',
    location: '',
  });
  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(initialPage || 1);
  const [totalPages, setTotalPages] = useState(
    initialTotalPages ?? Math.max(1, Math.ceil((initialJobs?.length || 0) / 50))
  );
  const [totalJobs, setTotalJobs] = useState(
    initialTotalJobs ?? (initialJobs?.length || 0)
  );

  const isInitialSearchRender = useRef(true);

  const skipNextDebounce = useRef(false);
  const fetchFilteredJobs = async (
    page: number = 1,
    filterOverrides?: FilterOptions
  ) => {
    try {
      setLoading(true);
      const activeFilters = filterOverrides ?? {
        ...filters,
        search: searchQuery,
        location: locationQuery,
      };
      const response = await getJobs({
        page,
        limit: 50,
        search: activeFilters.search.trim() || undefined,
        location: activeFilters.location.trim() || undefined,
        type: activeFilters.jobTypes[0] || undefined,
      });
      if (response.success && response.data) {
        setJobs(response.data.data);
        setCurrentPage(response.data.pagination.page);
        setTotalPages(response.data.pagination.totalPages);
        setTotalJobs(response.data.pagination.total);
      }
    } catch (error) {
      console.error('Error fetching jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialJobs && initialJobs.length > 0) {
      setJobs(initialJobs);
      const limit = 50;
      setTotalJobs(initialTotalJobs ?? initialJobs.length);
      setCurrentPage(initialPage ?? 1);
      setTotalPages(
        initialTotalPages ?? Math.max(1, Math.ceil(initialJobs.length / limit))
      );
    } else {
      fetchFilteredJobs(1);
    }
  }, [
    initialJobs,
    initialTotalJobs,
    initialPage,
    initialTotalPages
  ]);

  useEffect(() => {
    if (isInitialSearchRender.current) {
      isInitialSearchRender.current = false;
      return;
    }
    if (skipNextDebounce.current) {
      skipNextDebounce.current = false;
      return;
    }
    const timer = setTimeout(() => {
      fetchFilteredJobs(1, {
        ...filters,
        search: searchQuery,
        location: locationQuery,
      });
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery, locationQuery]);
  const filteredJobs = jobs || [];

  const openJob = async (job: Job) => {
    setSelectedJob(job);

    try {
      const response = await getJobById(job.id);
      if (response.success && response.data) {
        setSelectedJob(current =>
          current?.id === job.id ? response.data : current
        );
      }
    } catch (error) {
      console.error('Error fetching job details:', error);
    }
  };

  const handleApplyFilters = (newFilters: FilterOptions) => {
    skipNextDebounce.current =
      searchQuery !== newFilters.search ||
      locationQuery !== newFilters.location;
    setFilters(newFilters);
    setSearchQuery(newFilters.search);
    setLocationQuery(newFilters.location);
    fetchFilteredJobs(1, newFilters);
  };
  const handleClearFilters = () => {
    const emptyFilters: FilterOptions = {
      jobTypes: [],
      search: '',
      location: '',
    };
    skipNextDebounce.current =
      searchQuery !== '' || locationQuery !== '';
    setFilters(emptyFilters);
    setSearchQuery('');
    setLocationQuery('');
    fetchFilteredJobs(1, emptyFilters);
  };
  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      fetchFilteredJobs(newPage, {
        ...filters,
        search: searchQuery,
        location: locationQuery,
      });
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    }
  };

  return (
    <div className="min-h-screen bg-background pt-24">
      <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
        <div className="px-0 py-6 sm:px-2 lg:px-6">
          <div className="text-center mb-6">
            <h1 className="text-6xl text-foreground font-bold mb-2">
              Browse All Jobs
            </h1>
            <p className="text-sm text-foreground">
              Explore opportunities that align with your career goals.
            </p>
          </div>
          <Card className="transition-colors border-none shadow-none bg-card">
            <CardContent>
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-center gap-3 pt-4">
                <div className="w-full flex flex-col sm:flex-row sm:items-center gap-3 bg-background border border-border shadow-sm hover:shadow-md transition-shadow py-2 px-2 rounded-md lg:flex-1">
                  <div className="flex items-center flex-1 group">
                    <Search className="w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors ml-1" />
                    <Input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Job title, keywords, or company"
                      className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 text-muted-foreground placeholder:text-muted-foreground h-11"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          fetchFilteredJobs(1);
                        }
                      }}
                    />
                  </div>
                  <div className="flex items-center flex-1 group">
                    <MapPin className="w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors ml-1" />
                    <Input
                      type="text"
                      value={locationQuery}
                      onChange={(e) => setLocationQuery(e.target.value)}
                      placeholder="Location"
                      className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 text-muted-foreground h-11"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          fetchFilteredJobs(1);
                        }
                      }}
                    />
                  </div>
                  <Button
                    onClick={() => fetchFilteredJobs(1)}
                    className="bg-primary hover:bg-primary text-background font-semibold h-9 px-8 transition-colors"
                    size="sm"
                  >
                    Search
                  </Button>
                </div>

                <div className="flex w-full gap-2 lg:w-auto">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={onToggleFilters}
                    className={`h-11 w-full flex-1 gap-2 lg:w-11 lg:flex-none hover:bg-accent ${showFilters
                      ? 'bg-background text-foreground border-primary'
                      : ''
                      }`}
                  >
                    <SlidersHorizontal className="h-4 w-4 shrink-0" />
                    <span className="lg:hidden">Filter</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() =>
                      setViewMode((current) =>
                        current === 'grid' ? 'masonry' : 'grid'
                      )
                    }
                    className="h-11 w-full flex-1 gap-2 lg:w-11 lg:flex-none bg-background text-foreground hover:bg-primary hover:text-background transition-colors"
                  >
                    {viewMode === 'grid' ? (
                      <LayoutGrid className="h-4 w-4 shrink-0" />
                    ) : (
                      <Grid3x3 className="h-4 w-4 shrink-0" />
                    )}
                    <span className="lg:hidden">Grid</span>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {showFilters && (
          <FilterPanel
            onClose={onToggleFilters}
            onApplyFilters={handleApplyFilters}
            initialFilters={{
              ...filters,
              search: searchQuery,
              location: locationQuery,
            }}
          />
        )}
        {selectedJob && (
          <JobDetailModal
            job={selectedJob}
            isSaved={savedJobs.has(selectedJob.id)}
            onSave={() => onSaveJob(selectedJob.id)}
            onApply={() => onApplyJob(selectedJob)}
            onClose={() => setSelectedJob(null)}
          />
        )}

        <main className="px-0 py-6 sm:px-2 lg:px-6 lg:py-8">
          <div className="flex flex-row items-center justify-between gap-2 mb-6">
            <h2 className="text-xl sm:text-2xl font-bold text-foreground whitespace-nowrap">
              Available Jobs
            </h2>
            {totalJobs > 0 && (
              <Badge
                variant="secondary"
                className="shrink-0 bg-card text-foreground hover:bg-primary hover:text-background"
              >
                {jobs.length} of {totalJobs} jobs
              </Badge>
            )}
          </div>
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[...Array(6)].map((_, i) => (
                <Card key={i} className="border-2 border-border">
                  <CardContent className="p-6">
                    <div className="space-y-3">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-4 w-1/2" />
                      <Skeleton className="h-20 w-full" />
                      <div className="flex gap-2">
                        <Skeleton className="h-6 w-16" />
                        <Skeleton className="h-6 w-20" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {!loading && (
            <>
              {viewMode === 'grid' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {filteredJobs.map((job) => (
                    <JobCard
                      key={job.id}
                      job={job}
                      isSaved={savedJobs.has(job.id)}
                      onSave={() => onSaveJob(job.id)}
                      onApply={() => onApplyJob(job)}
                      onClick={() => {
                        void openJob(job);
                      }}
                      searchTerms={[searchQuery, locationQuery]}
                    />
                  ))}
                </div>
              ) : (
                <div className="columns-1 md:columns-2 lg:columns-3 gap-6 space-y-6">
                  {filteredJobs.map((job) => (
                    <div key={job.id} className="break-inside-avoid">
                      <JobCard
                        job={job}
                        isSaved={savedJobs.has(job.id)}
                        onSave={() => onSaveJob(job.id)}
                        onApply={() => onApplyJob(job)}
                        onClick={() => {
                        void openJob(job);
                      }}
                        compact
                        searchTerms={[searchQuery, locationQuery]}
                      />
                    </div>
                  ))}
                </div>
              )}

              {filteredJobs.length === 0 && (
                <Card className="mt-12 border-2 border-border">
                  <CardContent className="p-12 text-center">
                    <div className="mx-auto w-16 h-16 mb-4 rounded-full bg-muted flex items-center justify-center">
                      <Search className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">
                      No jobs found
                    </h3>
                    <p className="text-muted-foreground mb-4">
                      Try adjusting your search criteria or filters
                    </p>
                    <Button
                      variant="outline"
                      onClick={handleClearFilters}
                      className="hover:bg-accent"
                    >
                      Clear all filters
                    </Button>
                  </CardContent>
                </Card>
              )}

              {totalPages > 1 && (
                <div className="mt-12">
                  <Separator className="mb-6" />
                  <div className="flex justify-center items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage === 1}
                      className="hover:bg-accent"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <div className="flex items-center gap-1">
                      {Array.from(
                        { length: Math.min(5, totalPages) },
                        (_, i) => {
                          let pageNum;
                          if (totalPages <= 5) {
                            pageNum = i + 1;
                          } else if (currentPage <= 3) {
                            pageNum = i + 1;
                          } else if (currentPage >= totalPages - 2) {
                            pageNum = totalPages - 4 + i;
                          } else {
                            pageNum = currentPage - 2 + i;
                          }
                          return (
                            <Button
                              key={pageNum}
                              variant={
                                currentPage === pageNum
                                  ? 'default'
                                  : 'outline'
                              }
                              size="icon"
                              onClick={() => handlePageChange(pageNum)}
                              className={`w-10 h-10 ${currentPage === pageNum
                                ? 'bg-primary text-background hover:bg-primary hover:text-background'
                                : 'hover:bg-accent'
                                }`}
                            >
                              {pageNum}
                            </Button>
                          );
                        }
                      )}
                    </div>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage === totalPages}
                      className="hover:bg-accent"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="text-center text-foreground text-sm mt-4">
                    Page {currentPage} of {totalPages}
                  </p>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
