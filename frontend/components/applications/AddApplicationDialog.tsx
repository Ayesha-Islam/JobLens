'use client';

import { useEffect, useState } from 'react';
import { Building2, MapPin, Search } from 'lucide-react';
import {
  ApplicationStatus,
  Job,
  JobApplication,
} from '@/types';
import { createApplication, getJobs } from '@/lib/api';
import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_ORDER,
} from '@/lib/applications';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

interface AddApplicationDialogProps {
  token: string;
  onClose: () => void;
  onCreated: (application: JobApplication) => void;
}

export function AddApplicationDialog({
  token,
  onClose,
  onCreated,
}: AddApplicationDialogProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Job[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<Job | null>(null);
  const [status, setStatus] = useState<ApplicationStatus>('APPLIED');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const response = await getJobs({
          page: 1,
          limit: 20,
          search: query.trim() || undefined,
        });
        if (!cancelled && response.success && response.data) {
          setResults(response.data.data);
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Error searching jobs:', err);
          setError('Failed to load jobs.');
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const handleCreate = async () => {
    if (!selected) {
      setError('Select a job first.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const response = await createApplication(token, {
        jobId: selected.id,
        status,
        notes: notes.trim() || null,
      });

      if (response.success && response.data) {
        onCreated(response.data);
        onClose();
      } else {
        setError('Failed to add application.');
      }
    } catch (err) {
      console.error('Error creating application:', err);
      setError(
        err instanceof Error && err.message.includes('already')
          ? 'This job is already in your applications.'
          : 'Failed to add application.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-background border-border sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add application</DialogTitle>
          <DialogDescription>
            Find the job you applied to and add it to your tracker.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!selected ? (
            <>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by role, company, or location..."
                  className="pl-10"
                  autoFocus
                />
              </div>

              <div className="max-h-72 overflow-y-auto rounded-xl border border-border divide-y divide-border">
                {searching ? (
                  <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                    Searching jobs...
                  </p>
                ) : results.length === 0 ? (
                  <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                    No jobs found.
                  </p>
                ) : (
                  results.map((job) => (
                    <button
                      key={job.id}
                      type="button"
                      onClick={() => setSelected(job)}
                      className="w-full px-4 py-3 text-left transition-colors hover:bg-accent"
                    >
                      <p className="font-semibold text-foreground">{job.position}</p>
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="h-3 w-3" />
                          {job.company}
                        </span>
                        {job.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {job.location}
                          </span>
                        )}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-border bg-card px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-foreground">{selected.position}</p>
                  <p className="text-sm text-muted-foreground">{selected.company}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelected(null)}
                >
                  Change
                </Button>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="add-application-status">Status</Label>
              <Select
                value={status}
                onValueChange={(value) => setStatus(value as ApplicationStatus)}
              >
                <SelectTrigger id="add-application-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {APPLICATION_STATUS_ORDER.map((value) => (
                    <SelectItem key={value} value={value}>
                      {APPLICATION_STATUS_LABELS[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="add-application-notes">Notes</Label>
            <Textarea
              id="add-application-notes"
              value={notes}
              maxLength={10_000}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Optional notes about this application..."
              className="min-h-24"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={handleCreate} disabled={!selected || saving}>
            {saving ? 'Adding...' : 'Add application'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
