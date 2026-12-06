'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  ArrowLeft,
  Award,
  Briefcase,
  CircleX,
  Clock3,
  Plus,
} from 'lucide-react';
import {
  ApplicationStatus,
  JobApplication,
  UpdateApplicationPayload,
} from '@/types';
import {
  deleteApplication,
  getApplications,
  updateApplication,
} from '@/lib/api';
import { ApplicationBoard } from '@/components/applications/ApplicationBoard';
import { ApplicationDialog } from '@/components/applications/ApplicationDialog';
import { AddApplicationDialog } from '@/components/applications/AddApplicationDialog';
import { JobDetailModal } from '@/components/JobDetailModal';
import { Button } from '@/components/ui/button';

type SessionWithBackendToken = {
  backendToken?: string;
};

export default function ApplicationsPage() {
  const router = useRouter();
  const { data: session, status } = useSession();

  const [applications, setApplications] = useState<JobApplication[]>([]);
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

  useEffect(() => {
    if (status === 'loading') return;

    if (status === 'unauthenticated') {
      router.push('/login');
      return;
    }

    if (!token) {
      setLoading(false);
      setError('Your session is missing a backend token. Please sign in again.');
      return;
    }

    loadApplications(token);
  }, [loadApplications, router, status, token]);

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
                My applications
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Keep every application, interview, and offer in one place.
              </p>
            </div>
            <Button onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" />
              Add application
            </Button>
          </div>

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
        </header>

        {error && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        {applications.length === 0 ? (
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
    </div>
  );
}
