'use client';

import { useCallback, useEffect, useMemo, useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  ArrowLeft,
  Award,
  Bookmark,
  Briefcase,
  CircleX,
  Clock3,
  Building2,
  MapPin,
  Plus,
  Search,
} from 'lucide-react';
import {
  ApplicationStatus,
  JobApplication,
  SavedJob,
  UpdateApplicationPayload,
} from '@/types';
import {
  createApplication,
  deleteApplication,
  getApplications,
  getRawSavedJobs,
  unsaveJob,
  updateApplication,
} from '@/lib/api';
import { ApplicationBoard } from '@/components/applications/ApplicationBoard';
import { ApplicationDialog } from '@/components/applications/ApplicationDialog';
import { AddApplicationDialog } from '@/components/applications/AddApplicationDialog';
import { SavedJobRow } from '@/components/applications/SavedJobRow';
import { JobDetailModal } from '@/components/JobDetailModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type SessionWithBackendToken = {
  backendToken?: string;
};

export default function ApplicationsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-primary" />
        </div>
      }
    >
      <ApplicationsPageContent />
    </Suspense>
  );
}

function ApplicationsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();

  const [tab, setTab] = useState<'applications' | 'saved'>(
    searchParams.get('tab') === 'saved' ? 'saved' : 'applications'
  );

  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [savedLoading, setSavedLoading] = useState(true);
  const [savedViewing, setSavedViewing] = useState<SavedJob | null>(null);
  const [savedSearch, setSavedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [selected, setSelected] = useState<JobApplication | null>(null);
  const [viewing, setViewing] = useState<JobApplication | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const token = (session as SessionWithBackendToken | null)?.backendToken;

  const summary = useMemo(() => {
    return applications.reduce(
      (result, application) => {
        if (['APPLIED', 'SCREENING', 'INTERVIEW'].includes(application.status)) {
          result.active++;
        }
        if (application.status === 'OFFER') result.offers++;
        if (['REJECTED', 'WITHDRAWN'].includes(application.status)) result.closed++;
        return result;
      },
      { active: 0, offers: 0, closed: 0 }
    );
  }, [applications]);

  const filteredSavedJobs = useMemo(() => {
    const query = savedSearch.trim().toLowerCase();
    if (!query) return savedJobs;

    return savedJobs.filter((item) =>
      item.job.position.toLowerCase().includes(query) ||
      item.job.company.toLowerCase().includes(query) ||
      (item.job.location ?? '').toLowerCase().includes(query)
    );
  }, [savedJobs, savedSearch]);

  const savedCompanies = useMemo(
    () => new Set(savedJobs.map((item) => item.job.company.toLowerCase())).size,
    [savedJobs]
  );
  const savedLocations = useMemo(
    () => new Set(savedJobs.map((item) => (item.job.location ?? '').toLowerCase()).filter(Boolean)).size,
    [savedJobs]
  );
  const savedTypes = useMemo(
    () => new Set(savedJobs.map((item) => item.job.type)).size,
    [savedJobs]
  );

  const loadApplications = useCallback(async (authToken: string) => {
    try {
      setError(null);
      const response = await getApplications(authToken);
      if (response.success && response.data) {
        setApplications(response.data);
      } else {
        setError('Failed to load applications.');
      }
    } catch (err) {
      console.error('Error fetching applications:', err);
      setError('Failed to load applications.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSavedJobs = useCallback(async (authToken: string) => {
    try {
      const response = await getRawSavedJobs(authToken);
      if (response.success && response.data) {
        setSavedJobs(response.data);
      }
    } catch (err) {
      console.error('Error fetching saved jobs:', err);
    } finally {
      setSavedLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === 'loading') return;

    if (status === 'unauthenticated') {
      router.push('/login');
      return;
    }

    if (!token) {
      setLoading(false);
      setSavedLoading(false);
      setError('Your session is missing a backend token. Please sign in again.');
      return;
    }

    loadApplications(token);
    loadSavedJobs(token);
  }, [loadApplications, loadSavedJobs, router, status, token]);

  const switchTab = (nextTab: 'applications' | 'saved') => {
    setTab(nextTab);
    router.replace(nextTab === 'saved' ? '/applications?tab=saved' : '/applications');
  };

  const trackJob = (jobId: string): boolean => {
    if (!token) {
      router.push('/login');
      return false;
    }

    if (applications.some((item) => item.jobId === jobId)) {
      return true;
    }

    createApplication(token, { jobId })
      .then((response) => {
        if (response.success && response.data) {
          setApplications((current) => [response.data, ...current]);
        }
      })
      .catch((error) => {
        if ((error as { status?: number } | null)?.status === 409) return;
        console.error('Failed to track application:', error);
      });

    return true;
  };

  const handleUnsave = async (savedJob: SavedJob) => {
    if (!token) return;

    const previous = savedJobs;
    setSavedJobs((current) => current.filter((item) => item.id !== savedJob.id));

    try {
      await unsaveJob(savedJob.jobId, token);
    } catch (err) {
      console.error('Error removing saved job:', err);
      setSavedJobs(previous);
    }
  };

  const handleStatusChange = async (id: number, nextStatus: ApplicationStatus) => {
    if (!token) return;

    const previous = applications;
    setUpdatingId(id);
    setError(null);
    setApplications((current) =>
      current.map((application) =>
        application.id === id ? { ...application, status: nextStatus } : application
      )
    );

    try {
      const response = await updateApplication(token, id, { status: nextStatus });
      if (response.success && response.data) {
        setApplications((current) =>
          current.map((application) =>
            application.id === id ? response.data : application
          )
        );
      }
    } catch (err) {
      console.error('Error updating application status:', err);
      setApplications(previous);
      setError('Failed to update application status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSave = async (id: number, payload: UpdateApplicationPayload) => {
    if (!token) return;

    setSaving(true);
    setError(null);

    try {
      const response = await updateApplication(token, id, payload);
      if (response.success && response.data) {
        setApplications((current) =>
          current.map((application) =>
            application.id === id ? response.data : application
          )
        );
        setSelected(null);
      } else {
        setError('Failed to update application.');
      }
    } catch (err) {
      console.error('Error updating application:', err);
      setError('Failed to update application.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (application: JobApplication) => {
    if (!token) return;
    if (!window.confirm(`Delete the application for ${application.job.position}?`)) {
      return;
    }

    setError(null);
    try {
      await deleteApplication(token, application.id);
      setApplications((current) =>
        current.filter((item) => item.id !== application.id)
      );
    } catch (err) {
      console.error('Error deleting application:', err);
      setError('Failed to delete application.');
    }
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-b-2 border-primary" />
          <p className="text-muted-foreground">Loading applications...</p>
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated') return null;

  return (
    <div className="min-h-screen bg-background pt-24 pb-16 px-4">
      <div className="mx-auto max-w-6xl space-y-6">
        <Link
          href="/jobs"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Browse Jobs
        </Link>

        <header className="space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Job tracker
              </p>
              <h1 className="mt-1 text-3xl font-bold text-foreground">
                {tab === 'applications' ? 'My applications' : 'Saved jobs'}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {tab === 'applications'
                  ? 'Track applications, interviews, and offers in one place.'
                  : 'Roles you bookmarked while browsing. Add one to your tracker when you apply.'}
              </p>
            </div>
            {tab === 'applications' && (
              <Button onClick={() => setAdding(true)}>
                <Plus className="h-4 w-4" />
                Add application
              </Button>
            )}
          </div>

          {tab === 'applications' ? (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Briefcase className="h-4 w-4" />
                  <span className="text-xs font-medium">Total</span>
                </div>
                <p className="mt-2 text-2xl font-bold text-foreground">{applications.length}</p>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Clock3 className="h-4 w-4" />
                  <span className="text-xs font-medium">In progress</span>
                </div>
                <p className="mt-2 text-2xl font-bold text-foreground">{summary.active}</p>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Award className="h-4 w-4" />
                  <span className="text-xs font-medium">Offers</span>
                </div>
                <p className="mt-2 text-2xl font-bold text-foreground">{summary.offers}</p>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <CircleX className="h-4 w-4" />
                  <span className="text-xs font-medium">Closed</span>
                </div>
                <p className="mt-2 text-2xl font-bold text-foreground">{summary.closed}</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Bookmark className="h-4 w-4" />
                  <span className="text-xs font-medium">Saved</span>
                </div>
                <p className="mt-2 text-2xl font-bold text-foreground">{savedJobs.length}</p>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Building2 className="h-4 w-4" />
                  <span className="text-xs font-medium">Companies</span>
                </div>
                <p className="mt-2 text-2xl font-bold text-foreground">{savedCompanies}</p>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="h-4 w-4" />
                  <span className="text-xs font-medium">Locations</span>
                </div>
                <p className="mt-2 text-2xl font-bold text-foreground">{savedLocations}</p>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Briefcase className="h-4 w-4" />
                  <span className="text-xs font-medium">Types</span>
                </div>
                <p className="mt-2 text-2xl font-bold text-foreground">{savedTypes}</p>
              </div>
            </div>
          )}
        </header>

        {error && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="flex gap-1 border-b border-border">
          <button
            type="button"
            onClick={() => switchTab('applications')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === 'applications'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Briefcase className="h-4 w-4" />
            Applications
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
              {applications.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => switchTab('saved')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === 'saved'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Bookmark className="h-4 w-4" />
            Saved
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
              {savedJobs.length}
            </span>
          </button>
        </div>

        {tab === 'saved' ? (
          savedLoading ? (
            <div className="py-16 text-center text-sm text-muted-foreground">
              Loading saved jobs...
            </div>
          ) : savedJobs.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center">
              <Bookmark className="mx-auto mb-4 h-16 w-16 text-muted-foreground" />
              <h2 className="text-xl font-bold text-foreground">No saved jobs</h2>
              <p className="mt-2 text-muted-foreground">
                Bookmark a job while browsing to keep it here.
              </p>
              <Button asChild className="mt-6">
                <Link href="/jobs">Browse jobs</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="overflow-hidden rounded-2xl border border-border bg-card">
                <div className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative w-full sm:max-w-md">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={savedSearch}
                      onChange={(event) => setSavedSearch(event.target.value)}
                      placeholder="Search saved jobs..."
                      className="pl-10"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Showing {filteredSavedJobs.length} of {savedJobs.length}
                  </p>
                </div>
              </div>

              {filteredSavedJobs.length === 0 ? (
                <div className="rounded-2xl border border-border bg-card px-6 py-14 text-center">
                  <p className="text-muted-foreground">No saved jobs match this search.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredSavedJobs.map((savedJob) => (
                    <SavedJobRow
                      key={savedJob.id}
                      savedJob={savedJob}
                      onClick={() => setSavedViewing(savedJob)}
                      onRemove={() => handleUnsave(savedJob)}
                      onApply={() => trackJob(savedJob.jobId)}
                    />
                  ))}
                </div>
              )}
            </div>
          )
        ) : applications.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center">
            <Briefcase className="mx-auto mb-4 h-16 w-16 text-muted-foreground" />
            <h2 className="text-xl font-bold text-foreground">No applications yet</h2>
            <p className="mt-2 text-muted-foreground">
              Add a job to start tracking your application progress.
            </p>
            <Button className="mt-6" onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" />
              Add application
            </Button>
          </div>
        ) : (
          <ApplicationBoard
            applications={applications}
            updatingId={updatingId}
            onOpen={setViewing}
            onStatusChange={handleStatusChange}
            onEdit={setSelected}
            onDelete={handleDelete}
          />
        )}
      </div>

      <ApplicationDialog
        application={selected}
        isSaving={saving}
        onClose={() => !saving && setSelected(null)}
        onSave={handleSave}
      />

      {adding && token && (
        <AddApplicationDialog
          token={token}
          onClose={() => setAdding(false)}
          onCreated={(application) => {
            setApplications((current) => [application, ...current]);
            setAdding(false);
          }}
        />
      )}

      {viewing && (
        <JobDetailModal
          job={viewing.job}
          showSaveButton={false}
          onClose={() => setViewing(null)}
        />
      )}

      {savedViewing && (
        <JobDetailModal
          job={savedViewing.job}
          isSaved
          onSave={() => handleUnsave(savedViewing)}
          onApply={() => trackJob(savedViewing.jobId)}
          onClose={() => setSavedViewing(null)}
        />
      )}
    </div>
  );
}
