import { describe, expect, it } from 'vitest';
import { buildJob, isTechJob } from '../../src/scrapers/job-builder';

const base = {
  title: 'Software Engineer',
  company: 'Acme',
  url: 'https://example.com/jobs/1',
  source: 'Test',
};

describe('isTechJob', () => {
  it('accepts technical titles', () => {
    for (const title of [
      'Software Engineer',
      'Senior Backend Developer',
      'DevOps Engineer',
      'Data Analyst',
      'Machine Learning Engineer',
      'QA Automation Engineer',
      'Site Reliability Engineer',
      'Mobile Developer (iOS)',
      'Security Engineer',
      'Cloud Architect',
      'Embedded Firmware Engineer',
    ]) {
      expect(isTechJob(title)).toBe(true);
    }
  });

  it('rejects non-technical titles', () => {
    for (const title of [
      'Executive Assistant',
      'Elementary Teacher K 5',
      'Cleaner',
      'Social Media Manager',
      'Paralegal',
      'Payroll Specialist',
      'Virtual Assistant',
      'Specialty Representative, Urology',
      'Operations Coordinator',
      'Data Entry Clerk',
      'Help Desk',
      'Sales Engineer',
      'Technical Recruiter',
    ]) {
      expect(isTechJob(title)).toBe(false);
    }
  });

  it('rejects tech-adjacent non-engineering titles', () => {
    for (const title of ['Product Manager', 'Scrum Master', 'Business Analyst']) {
      expect(isTechJob(title)).toBe(false);
    }
  });
});

describe('buildJob tech filter', () => {
  it('drops a non-technical job before it becomes a record', () => {
    expect(buildJob({ ...base, title: 'Social Media Manager' })).toBeNull();
    expect(buildJob({ ...base, title: 'Executive Assistant' })).toBeNull();
  });

  it('keeps a technical job', () => {
    const job = buildJob({ ...base, title: 'Backend Engineer' });
    expect(job).not.toBeNull();
    expect(job?.title).toBe('Backend Engineer');
  });
});
