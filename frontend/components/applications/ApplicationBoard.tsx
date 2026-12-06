'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { ApplicationStatus, JobApplication } from '@/types';
import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_ORDER,
} from '@/lib/applications';
import { ApplicationCard } from './ApplicationCard';
import { Input } from '@/components/ui/input';

interface ApplicationBoardProps {
  applications: JobApplication[];
  updatingId: number | null;
  onOpen: (application: JobApplication) => void;
  onStatusChange: (id: number, status: ApplicationStatus) => void;
  onEdit: (application: JobApplication) => void;
  onDelete: (application: JobApplication) => void;
}

type StatusFilter = 'ALL' | ApplicationStatus;

export function ApplicationBoard({
  applications,
  updatingId,
  onOpen,
  onStatusChange,
  onEdit,
  onDelete,
}: ApplicationBoardProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const counts = useMemo(() => {
    return applications.reduce<Record<string, number>>((result, application) => {
      result[application.status] = (result[application.status] ?? 0) + 1;
      return result;
    }, {});
  }, [applications]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return applications.filter((application) => {
      if (statusFilter !== 'ALL' && application.status !== statusFilter) {
        return false;
      }
      if (!query) return true;

      return (
        application.job.position.toLowerCase().includes(query) ||
        application.job.company.toLowerCase().includes(query) ||
        (application.job.location ?? '').toLowerCase().includes(query)
      );
    });
  }, [applications, search, statusFilter]);

  const tabs: { value: StatusFilter; label: string; count: number }[] = [
    { value: 'ALL', label: 'All', count: applications.length },
    ...APPLICATION_STATUS_ORDER.map((status) => ({
      value: status,
      label: APPLICATION_STATUS_LABELS[status],
      count: counts[status] ?? 0,
    })),
  ];

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search applications..."
              className="pl-10"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Showing {filtered.length} of {applications.length}
          </p>
        </div>

        <div className="overflow-x-auto">
          <div className="flex min-w-max px-2">
            {tabs.map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setStatusFilter(tab.value)}
                  className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                    active
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab.label}
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      active
                        ? 'bg-primary/15 text-primary'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-14 text-center">
          <p className="text-muted-foreground">No applications match this view.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((application) => (
            <ApplicationCard
              key={application.id}
              application={application}
              isUpdating={updatingId === application.id}
              onClick={() => onOpen(application)}
              onStatusChange={onStatusChange}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
