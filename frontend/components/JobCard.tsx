import { Bookmark, MapPin, Briefcase, DollarSign, Clock, Building2, Loader2 } from 'lucide-react';
import { Job } from '@/types';
import { formatJobType, formatRelativeTime } from '@/lib/utils';
import { safeHttpUrl } from '@/lib/url';
import { Card, CardContent, CardHeader, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

function HighlightText({
  text,
  searchTerms = [],
}: {
  text: string;
  searchTerms?: string[];
}) {
  const terms = [...new Set(
    searchTerms
      .flatMap((term) => term.trim().split(/\s+/))
      .filter(Boolean)
  )];

  if (!terms.length || !text) return <>{text}</>;

  const escapedTerms = terms.map((term) =>
    term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  );

  const regex = new RegExp(`(${escapedTerms.join('|')})`, 'gi');
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, index) => {
        const isMatch = terms.some(
          (term) => term.toLowerCase() === part.toLowerCase()
        );

        return isMatch ? (
          <mark
            key={index}
            className="bg-yellow-200 text-yellow-950 dark:bg-yellow-400 dark:text-black rounded-sm px-0.5"
          >
            {part}
          </mark>
        ) : (
          part
        );
      })}
    </>
  );
}

interface JobCardProps {
  job: Job;
  isSaved?: boolean;
  isSaveLoading?: boolean;
  showSaveButton?: boolean;
  onSave?: () => void;
  onApply?: () => boolean;
  onClick: () => void;
  compact?: boolean;
  searchTerms?: string[];
}

export function JobCard({
  job,
  isSaved = false,
  isSaveLoading = false,
  showSaveButton = true,
  onSave,
  onApply,
  onClick,
  compact = false,
  searchTerms = [],
}: JobCardProps) {
  const relativeTimeSource = job.postedAt || job.scrapedAt;
  const applyUrl = safeHttpUrl(job.url);

  return (
    <Card
      onClick={onClick}
      className={`relative bg-card border-none hover:shadow-2xl hover:scale-[1.02] hover:border-border transition-all duration-300 cursor-pointer group flex flex-col ${compact ? 'h-full' : ''
        }`}
    >
      {showSaveButton && (
        <Button
          onClick={(e) => {
            e.stopPropagation();
            if (!isSaveLoading) {
              onSave?.();
            }
          }}
          variant="ghost"
          size="icon"
          disabled={isSaveLoading}
          aria-label={isSaved ? 'Unsave job' : 'Save job'}
          title={isSaved ? 'Unsave job' : 'Save job'}
          className="absolute top-4 right-4 z-10 hover:bg-popover/10 rounded-full disabled:opacity-70"
        >
          {isSaveLoading ? (
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
          ) : (
            <Bookmark
              className={`w-5 h-5 transition-all ${isSaved
                ? 'fill-primary stroke-primary'
                : 'stroke-primary hover:fill-primary/50'
                }`}
            />
          )}
        </Button>
      )}

      <CardHeader className="pb-3">
        {!compact && (
          <div className={showSaveButton ? 'pr-12' : ''}>
            <h3 className="font-bold text-lg text-foreground leading-tight mb-1">
              <HighlightText text={job.position} searchTerms={searchTerms} />            </h3>
            <div className="flex items-center gap-1 text-xs text-foreground">
              <Building2 className="w-4 h-4" />
              <p>
                <HighlightText text={job.company} searchTerms={searchTerms} />
              </p>
            </div>
          </div>
        )}

        {compact && (
          <div className={showSaveButton ? 'pr-12' : ''}>
            <h3 className="font-bold text-sm mb-1 line-clamp-2 text-foreground">
              <HighlightText text={job.position} searchTerms={searchTerms} />
            </h3>
            <p className="text-xs text-foreground flex items-center gap-1">
              <Building2 className="w-3 h-3 text-foreground" />
              <HighlightText text={job.company} searchTerms={searchTerms} />
            </p>
          </div>
        )}
      </CardHeader>

      {!compact && (
        <>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {job.location && (
                <Badge variant="outline" className="bg-popover border-border text-muted-foreground">
                  <MapPin className="w-3 h-3 mr-1" />
                  <HighlightText text={job.location} searchTerms={searchTerms} />
                </Badge>
              )}

              {job.type && (
                <Badge variant="outline" className="bg-popover border-border">
                  <Briefcase className="w-3 h-3 mr-1" />
                  <HighlightText text={formatJobType(job.type)} searchTerms={searchTerms} />
                </Badge>
              )}

              {job.salary && (
                <Badge variant="outline" className="bg-popover border-border">
                  <DollarSign className="w-3 h-3 mr-1" />
                  <HighlightText text={job.salary} searchTerms={searchTerms} />
                </Badge>
              )}

              {relativeTimeSource && (
                <Badge variant="outline" className="bg-popover border-border">
                  <Clock className="w-3 h-3 mr-1" />
                  {formatRelativeTime(relativeTimeSource)}
                </Badge>
              )}
            </div>

            {job.description && (
              <p className="text-sm text-foreground line-clamp-2 leading-relaxed whitespace-pre-line">
                <HighlightText
                  text={job.description}
                  searchTerms={searchTerms}
                />
              </p>
            )}

            {job.source && (
              <Badge variant="secondary" className="bg-popover border border-border">
                Source: {job.source}
              </Badge>
            )}
          </CardContent>

          <CardFooter className="pb-4 mt-auto">
            <Button
              onClick={(e) => {
                e.stopPropagation();

                if (!applyUrl) return;

                const allowed = onApply ? onApply() !== false : true;
                if (allowed) {
                  window.open(applyUrl, '_blank', 'noopener,noreferrer');
                }
              }}
              disabled={!applyUrl}
              className="w-full bg-background text-foreground hover:bg-popover hover:bg-primary hover:text-primary-foreground transition-colors"
            >
              {applyUrl ? 'Quick Apply' : 'Link unavailable'}
            </Button>
          </CardFooter>
        </>
      )}

      {compact && (
        <CardContent className="pt-0">
          {job.location && (
            <Badge variant="outline" className="bg-popover border-border">
              <MapPin className="w-3 h-3 mr-1" />
              <HighlightText text={job.location} searchTerms={searchTerms} />
            </Badge>
          )}
        </CardContent>
      )}
    </Card>
  );
}