import type { SalaryCurrency, SalaryPeriod } from '../lib/salary';

export type ScraperJobType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP' | 'FREELANCE' | 'UNKNOWN';
export type ExperienceLevel = 'JUNIOR' | 'MID' | 'SENIOR' | 'LEAD' | 'EXECUTIVE' | 'UNKNOWN';

export interface Job {
  id: string;
  title: string;
  company: string;
  companyLogo?: string | undefined;
  location: string;
  isRemote: boolean;
  timezone?: string | undefined;
  salary?: string | undefined;
  salaryMin?: number | undefined;
  salaryMax?: number | undefined;
  salaryCurrency?: SalaryCurrency | undefined;
  salaryPeriod?: SalaryPeriod | undefined;
  jobType: ScraperJobType;
  experienceLevel: ExperienceLevel;
  categories: string[];
  description: string;
  requirements: string[];
  responsibilities: string[];
  techStack: string[];
  benefits: string[];
  url: string;
  source: string;
  postedAt: string;
  scrapedAt: string;
  isActive: boolean;
}

export interface ScraperOptions {
  headless?: boolean;
  delay?: number;
  timeout?: number;
  userAgent?: string;
  maxRetries?: number;
}
