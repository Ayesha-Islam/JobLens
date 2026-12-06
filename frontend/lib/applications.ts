import { ApplicationStatus } from '@/types';

export const APPLICATION_STATUS_ORDER: ApplicationStatus[] = [
  'APPLIED',
  'SCREENING',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
  'WITHDRAWN',
];

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  APPLIED: 'Applied',
  SCREENING: 'Screening',
  INTERVIEW: 'Interview',
  OFFER: 'Offer',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
};

export const APPLICATION_STATUS_CLASSES: Record<ApplicationStatus, string> = {
  APPLIED: 'border-sky-500/30 bg-sky-500/10 text-sky-400',
  SCREENING: 'border-violet-500/30 bg-violet-500/10 text-violet-400',
  INTERVIEW: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
  OFFER: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
  REJECTED: 'border-rose-500/30 bg-rose-500/10 text-rose-400',
  WITHDRAWN: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400',
};

export function formatApplicationDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown date';

  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function toDateInputValue(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}
