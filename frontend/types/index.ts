export interface Job {
  id: string;
  company: string;
  position: string;
  location: string | null;
  salary: string | null;
  type: JobType;
  url: string;
  source: string;
  description: string | null;
  hash: string;
  isActive: boolean;
  scrapedAt: Date | string;
  createdAt: Date | string;
  updatedAt: Date | string;
  postedAt?: Date | string;
}

export type JobType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP' | 'FREELANCE' | 'UNKNOWN';

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  job: Job[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface Stats {
  total: number;
  addedToday: number;
  uniqueCompanies: number;
  bySource: { source: string; count: number }[];
  byType: { type: string; count: number }[];
}

export interface JobFilters {
  search?: string;
  type?: JobType | 'ALL';
  location?: string;
  sortBy?: 'recent' | 'oldest';
}

export interface User {
  id: string;
  email: string;
  name?: string;
  createdAt: Date | string;
}

export interface SavedJob {
  id: string;
  userId: string;
  jobId: string;
  job: Job;
  savedAt: Date | string;
}

export type ApplicationStatus =
  | 'APPLIED'
  | 'SCREENING'
  | 'INTERVIEW'
  | 'OFFER'
  | 'REJECTED'
  | 'WITHDRAWN';

export interface JobApplication {
  id: number;
  userId: number;
  jobId: string;
  status: ApplicationStatus;
  appliedAt: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  job: Job;
}

export interface CreateApplicationPayload {
  jobId: string;
  status?: ApplicationStatus;
  appliedAt?: string;
  notes?: string | null;
}

export interface UpdateApplicationPayload {
  status?: ApplicationStatus;
  appliedAt?: string;
  notes?: string | null;
}
