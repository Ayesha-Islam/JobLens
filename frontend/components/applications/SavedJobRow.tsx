'use client';

import {
  Bookmark,
  Building2,
  CalendarDays,
  ChevronRight,
  ExternalLink,
  MapPin,
} from 'lucide-react';
import { SavedJob } from '@/types';
import { formatApplicationDate } from '@/lib/applications';
import { formatJobType } from '@/lib/utils';
import { safeHttpUrl } from '@/lib/url';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface SavedJobRowProps {
  savedJob: SavedJob;
  onClick: () => void;
  onRemove: () => void;
  onApply: () => boolean;
}

export function SavedJobRow({ savedJob, onClick, onRemove, onApply }: SavedJobRowProps) {
  const { job } = savedJob;
  const applyUrl = safeHttpUrl(job.url);
  const initial = job.company.trim().charAt(0).toUpperCase() || '?';

  return (
    <Card
      onClick={onClick}
      className="group cursor-pointer overflow-hidden border-border bg-card transition-all hover:border-primary/40 hover:shadow-lg"
    >
      <CardContent className="p-0">
        <div className="flex gap-4 p-4 sm:gap-5 sm:p-5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-lg font-bold text-primary sm:h-14 sm:w-14">
            {initial}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold leading-tight text-foreground break-words sm:text-lg">
                  {job.position}
                </h3>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5" />
                    {job.company}
                  </span>
                  {job.location && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" />
                      {job.location}
                    </span>
                  )}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5" />
                    Saved {formatApplicationDate(String(savedJob.savedAt))}
                  </span>
                  <span>{job.source}</span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Badge variant="outline" className="border-border text-muted-foreground">
                  {formatJobType(job.type)}
                </Badge>
                <ChevronRight className="hidden h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 sm:block" />
              </div>
            </div>

            {job.description && (
              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground line-clamp-3">
                {job.description}
              </p>
            )}

            <div
              className="mt-4 flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between"
              onClick={(event) => event.stopPropagation()}
            >
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Bookmark className="h-3.5 w-3.5 fill-primary text-primary" />
                Bookmarked
              </span>

              <div className="flex items-center gap-1">
                {applyUrl && (
                  <Button variant="ghost" size="sm" asChild>
                    <a
                      href={applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(event) => {
                        event.stopPropagation();
                        if (onApply() === false) event.preventDefault();
                      }}
                    >
                      <ExternalLink className="h-4 w-4" />
                      Apply
                    </a>
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={(event) => {
                    event.stopPropagation();
                    onRemove();
                  }}
                >
                  <Bookmark className="h-4 w-4" />
                  Remove
                </Button>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
