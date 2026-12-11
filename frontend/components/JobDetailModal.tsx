import {
  Bookmark,
  MapPin,
  DollarSign,
  Briefcase,
  Globe,
  ExternalLink,
  Building2,
  Clock,
  Loader2,
} from 'lucide-react';

import { Job } from '@/types';
import { formatJobType, formatRelativeTime } from '@/lib/utils';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { safeHttpUrl } from '@/lib/url';

interface JobDetailModalProps {
  job: Job;
  isSaved?: boolean;
  isSaveLoading?: boolean;
  showSaveButton?: boolean;
  onSave?: () => void;
  onApply?: () => boolean;
  onClose: () => void;
}

export function JobDetailModal({
  job,
  isSaved = false,
  isSaveLoading = false,
  showSaveButton = true,
  onSave,
  onApply,
  onClose,
}: JobDetailModalProps) {
  const applyUrl = safeHttpUrl(job.url);
  const relativeTimeSource = job.postedAt || job.scrapedAt;

  return (
    <Dialog
      open={true}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="
          w-[calc(100%-1.5rem)]
          max-w-3xl
          h-[86vh]
          max-h-[86vh]
          p-0
          bg-background
          border border-border
          flex flex-col
          overflow-hidden
          rounded-xl
          sm:w-[calc(100%-2rem)]
          max-sm:fixed
          max-sm:left-1/2
          max-sm:top-auto
          max-sm:bottom-0
          max-sm:translate-x-[-50%]
          max-sm:translate-y-0
          max-sm:h-[90dvh]
          max-sm:max-h-[90dvh]
          max-sm:rounded-t-2xl
          max-sm:rounded-b-none
        "
      >
        <div className="flex justify-center pt-3 pb-1 shrink-0 sm:hidden">
          <div className="h-1.5 w-10 rounded-full bg-muted-foreground/30" />
        </div>
        <DialogHeader className="p-5 pb-4 sm:p-6 sm:pb-4 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <DialogTitle className="text-xl sm:text-2xl font-bold mb-2 text-foreground break-words">
                {job.position}
              </DialogTitle>
              <DialogDescription className="flex items-center gap-2 text-sm sm:text-base text-muted-foreground">
                <Building2 className="w-4 h-4 shrink-0" />
                <span className="font-medium break-words">
                  {job.company}
                </span>
              </DialogDescription>
            </div>
            {showSaveButton && (
              <Button
                variant={isSaved ? 'default' : 'outline'}
                size="icon"
                disabled={isSaveLoading}
                aria-label={isSaved ? 'Unsave job' : 'Save job'}
                title={isSaved ? 'Unsave job' : 'Save job'}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isSaveLoading) {
                    onSave?.();
                  }
                }}
                className={
                  isSaved
                    ? 'bg-primary hover:bg-muted disabled:opacity-70 shrink-0 sm:mr-10'
                    : 'hover:bg-accent border-border disabled:opacity-70 shrink-0 sm:mr-10'
                }
              >
                {isSaveLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Bookmark
                    className={`w-5 h-5 ${isSaved ? 'fill-current' : ''}`}
                  />
                )}
              </Button>
            )}
          </div>
        </DialogHeader>
        <ScrollArea className="flex-1 min-h-0 w-full">
          <div className="p-5 pt-2 sm:p-6 sm:pt-2 space-y-6">
            <div className="grid grid-cols-2 gap-3 sm:hidden">
              {job.location && (
                <div className="rounded-xl border border-border bg-card p-3 min-w-0">
                  <div className="flex items-center gap-2 text-muted-foreground mb-2">
                    <MapPin className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-medium">Location</span>
                  </div>
                  <p className="text-sm font-semibold text-foreground break-words">
                    {job.location}
                  </p>
                </div>
              )}
              {job.salary && (
                <div className="rounded-xl border border-border bg-card p-3 min-w-0">
                  <div className="flex items-center gap-2 text-muted-foreground mb-2">
                    <DollarSign className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-medium">Salary</span>
                  </div>
                  <p className="text-sm font-semibold text-foreground break-words">
                    {job.salary}
                  </p>
                </div>
              )}
              <div className="rounded-xl border border-border bg-card p-3 min-w-0">
                <div className="flex items-center gap-2 text-muted-foreground mb-2">
                  <Briefcase className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-medium">Job Type</span>
                </div>
                <p className="text-sm font-semibold text-foreground break-words">
                  {formatJobType(job.type)}
                </p>
              </div>
              {job.source && (
                <div className="rounded-xl border border-border bg-card p-3 min-w-0">
                  <div className="flex items-center gap-2 text-muted-foreground mb-2">
                    <Globe className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-medium">Source</span>
                  </div>
                  <p className="text-sm font-semibold text-foreground break-words">
                    {job.source}
                  </p>
                </div>
              )}
              {relativeTimeSource && (
                <div className="rounded-xl border border-border bg-card p-3 min-w-0 col-span-2">
                  <div className="flex items-center gap-2 text-muted-foreground mb-2">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-medium">Posted</span>
                  </div>
                  <p className="text-sm font-semibold text-foreground">
                    {formatRelativeTime(relativeTimeSource)}
                  </p>
                </div>
              )}
            </div>
            <div className="hidden sm:flex flex-wrap gap-2">
              {job.location && (
                <Badge variant="secondary" className="bg-popover border border-border hover:text-foreground">
                  <MapPin className="w-4 h-4 mr-1.5" />
                  {job.location}
                </Badge>
              )}
              <Badge variant="secondary" className="bg-popover border border-border hover:text-foreground">
                <Briefcase className="w-4 h-4 mr-1.5" />
                {formatJobType(job.type)}
              </Badge>
              {job.salary && (
                <Badge variant="secondary" className="bg-popover border border-border hover:text-foreground">
                  <DollarSign className="w-4 h-4 mr-1.5" />
                  {job.salary}
                </Badge>
              )}
              {job.source && (
                <Badge variant="secondary" className="bg-popover border border-border hover:text-foreground">
                  <Globe className="w-4 h-4 mr-1.5" />
                  {job.source}
                </Badge>
              )}
              {relativeTimeSource && (
                <Badge variant="outline" className="text-foreground border-border hover:text-foreground">
                  <Clock className="w-4 h-4 mr-1.5" />
                  {formatRelativeTime(relativeTimeSource)}
                </Badge>
              )}
            </div>
            <Separator />
            {job.description ? (
              <div>
                <h3 className="font-bold text-lg mb-3 text-muted-foreground">
                  Job Description
                </h3>
                <p className="text-foreground leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                  {job.description}
                </p>
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-muted-foreground">
                  No detailed description available
                </p>
              </div>
            )}
          </div>
        </ScrollArea>
        <div className="p-6 pt-2 shrink-0 space-y-3">
          {applyUrl ? (
            <Button
              asChild
              className="w-full bg-card hover:bg-primary text-foreground hover:text-background"
              size="lg"
            >
              <a
                href={applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(event) => {
                  const allowed = onApply ? onApply() !== false : true;
                  if (!allowed) event.preventDefault();
                }}
                className="flex items-center justify-center gap-2"
              >
                Apply Now
                <ExternalLink className="w-4 h-4" />
              </a>
            </Button>
          ) : (
            <Button className="w-full" size="lg" disabled>
              Link unavailable
              <ExternalLink className="w-4 h-4" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}