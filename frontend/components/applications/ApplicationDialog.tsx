'use client';

import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import {
  ApplicationStatus,
  JobApplication,
  UpdateApplicationPayload,
} from '@/types';
import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_ORDER,
  toDateInputValue,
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

interface ApplicationDialogProps {
  application: JobApplication | null;
  isSaving?: boolean;
  onClose: () => void;
  onSave: (id: number, payload: UpdateApplicationPayload) => void;
}

export function ApplicationDialog({
  application,
  isSaving = false,
  onClose,
  onSave,
}: ApplicationDialogProps) {
  const [status, setStatus] = useState<ApplicationStatus>('APPLIED');
  const [appliedAt, setAppliedAt] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!application) return;
    setStatus(application.status);
    setAppliedAt(toDateInputValue(application.appliedAt));
    setNotes(application.notes ?? '');
  }, [application]);

  if (!application) return null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!appliedAt) return;

    onSave(application.id, {
      status,
      appliedAt: new Date(`${appliedAt}T12:00:00`).toISOString(),
      notes: notes.trim() ? notes.trim() : null,
    });
  };

  return (
    <Dialog open={true} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-background border-border sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit application</DialogTitle>
          <DialogDescription>
            {application.job.position} at {application.job.company}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="application-status">Status</Label>
            <Select
              value={status}
              onValueChange={(value) => setStatus(value as ApplicationStatus)}
            >
              <SelectTrigger id="application-status">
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

          <div className="space-y-2">
            <Label htmlFor="application-date">Applied date</Label>
            <Input
              id="application-date"
              type="date"
              value={appliedAt}
              onChange={(event) => setAppliedAt(event.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="application-notes">Notes</Label>
            <Textarea
              id="application-notes"
              value={notes}
              maxLength={10_000}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Recruiter contact, interview details, follow-up notes..."
              className="min-h-36"
            />
            <p className="text-xs text-muted-foreground">
              {notes.length}/10,000 characters
            </p>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving || !appliedAt}>
              <Save className="h-4 w-4" />
              {isSaving ? 'Saving...' : 'Save changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
