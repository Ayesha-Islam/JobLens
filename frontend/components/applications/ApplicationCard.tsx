'use client';

import {
  Building2,
  CalendarDays,
  ChevronRight,
  ExternalLink,
  MapPin,
  Pencil,
  Trash2,
} from 'lucide-react';
import { ApplicationStatus, JobApplication } from '@/types';
import {
  APPLICATION_STATUS_CLASSES,
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_ORDER,
  formatApplicationDate,
} from '@/lib/applications';
import { safeHttpUrl } from '@/lib/url';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface ApplicationCardProps {
  application: JobApplication;
  isUpdating?: boolean;
  onClick: () => void;
  onStatusChange: (id: number, status: ApplicationStatus) => void;
  onEdit: (application: JobApplication) => void;
  onDelete: (application: JobApplication) => void;
}

export function ApplicationCard({
  application,
  isUpdating = false,
  onClick,
  onStatusChange,
  onEdit,
  onDelete,
}: ApplicationCardProps) {
  const { job } = application;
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
                    Applied {formatApplicationDate(application.appliedAt)}
                  </span>
                  <span>{job.source}</span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Badge
                  variant="outline"
                  className={APPLICATION_STATUS_CLASSES[application.status]}
                >
                  {APPLICATION_STATUS_LABELS[application.status]}
                </Badge>
                <ChevronRight className="hidden h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 sm:block" />
              </div>
            </div>

            {application.notes && (
              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground line-clamp-3">
                {application.notes}
              </p>
            )}

            <div
              className="mt-4 flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between"
              onClick={(event) => event.stopPropagation()}
            >
              <Select
                value={application.status}
                disabled={isUpdating}
                onValueChange={(value) =>
                  onStatusChange(application.id, value as ApplicationStatus)
                }
              >
                <SelectTrigger className="h-8 w-full sm:w-[150px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {APPLICATION_STATUS_ORDER.map((status) => (
                    <SelectItem key={status} value={status}>
                      {APPLICATION_STATUS_LABELS[status]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={(event) => {
                    event.stopPropagation();
                    onEdit(application);
                  }}
                >
                  <Pencil className="h-4 w-4" />
                  Edit
                </Button>
                {applyUrl && (
                  <Button variant="ghost" size="sm" asChild>
                    <a
                      href={applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(event) => event.stopPropagation()}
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
                    onDelete(application);
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </Button>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
