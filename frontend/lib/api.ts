import {
  Job,
  ApiResponse,
  PaginatedResponse,
  Stats,
  ApplicationStatus,
  JobApplication,
  CreateApplicationPayload,
  UpdateApplicationPayload,
} from '@/types';

const SERVER_API_URL =
  process.env.API_PROXY_TARGET ||
  (process.env.NODE_ENV === 'development'
    ? 'http://127.0.0.1:3001/api/v1'
    : process.env.INTERNAL_API_URL || 'http://api:3001/api/v1');

const API_URL = typeof window === 'undefined' ? SERVER_API_URL : '/api/v1';

type LoginResponse = ApiResponse<{ id: string; email: string; name: string }> & {
  token: string;
};

type SavedJobWithJob = {
  id: number;
  userId: number;
  jobId: string;
  savedAt: string;
  job: Job;
};

type FetchOptions = RequestInit & { skipUnauthorizedEvent?: boolean };

async function fetchAPI<T>(
  endpoint: string,
  options?: FetchOptions
): Promise<T> {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint.slice(1) : endpoint;
  const url = `${API_URL}/${cleanEndpoint}`;
  const { skipUnauthorizedEvent = false, ...init } = options ?? {};

  console.log('🌐 Fetching:', url);

  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init.headers,
      },
    });

    const data = await response.json();

    if (
      response.status === 401 &&
      !skipUnauthorizedEvent &&
      typeof window !== 'undefined'
    ) {
      window.dispatchEvent(new Event('joblens:unauthorized'));
    }

    if (!response.ok) {
      const error = Object.assign(
        new Error(data.error || 'Something went wrong'),
        { status: response.status }
      );

      if (response.status !== 409) {
        console.error('❌ API Error:', data);
      }

      throw error;
    }

    console.log('✅ API Success:', endpoint);
    return data;
  } catch (error) {
    const status = (error as { status?: number } | null)?.status;
    if (status !== 409) {
      console.error(`❌ API Error (${endpoint}):`, error);
    }
    throw error;
  }
}

function authHeaders(token?: string): HeadersInit {
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function registerUser(
  email: string,
  password: string,
  name: string
): Promise<ApiResponse<{ id: string; email: string; name: string }>> {
  return fetchAPI('auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, name }),
  });
}

type VerifyEmailResponse = {
  success: boolean;
  message: string;
  ticket: string;
};

export async function verifyEmail(
  token: string
): Promise<VerifyEmailResponse> {
  return fetchAPI(`auth/verify-email?token=${encodeURIComponent(token)}`);
}

export async function loginUser(
  email: string,
  password: string
): Promise<LoginResponse> {
  return fetchAPI('auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function exchangeAuthTicket(
  ticket: string
): Promise<LoginResponse> {
  return fetchAPI('auth/exchange-ticket', {
    method: 'POST',
    body: JSON.stringify({ ticket }),
  });
}

type PasswordResetResponse = {
  success: boolean;
  message: string;
  ticket: string;
};

export async function requestPasswordReset(
  email: string
): Promise<PasswordResetResponse> {
  return fetchAPI('auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(
  token: string,
  password: string,
  options?: { logoutAllSessions?: boolean }
): Promise<PasswordResetResponse> {
  return fetchAPI('auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({
      token,
      password,
      logoutAllSessions: options?.logoutAllSessions ?? true,
    }),
  });
}

export async function getCurrentUser(
  token: string
): Promise<ApiResponse<{ id: string; email: string; name: string }>> {
  return fetchAPI('auth/me', {
    headers: authHeaders(token),
  });
}

export async function updateProfile(
  token: string,
  payload: { name: string }
): Promise<ApiResponse<{ id: number; email: string; name: string }>> {
  return fetchAPI('auth/me', {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export async function changePassword(
  token: string,
  payload: { currentPassword: string; newPassword: string }
): Promise<ApiResponse<{ updated: boolean }>> {
  return fetchAPI('auth/change-password', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export async function deleteAccount(
  token: string,
  payload: { password: string }
): Promise<ApiResponse<{ deleted: boolean }>> {
  return fetchAPI('auth/me', {
    method: 'DELETE',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export async function getJobs(params?: {
  page?: number;
  limit?: number;
  search?: string;
  type?: string;
  location?: string;
  sortBy?: string;
}): Promise<ApiResponse<PaginatedResponse<Job>>> {
  const searchParams = new URLSearchParams();

  if (params?.page) searchParams.append('page', params.page.toString());
  if (params?.limit) searchParams.append('limit', params.limit.toString());
  if (params?.search && params.search.trim()) searchParams.append('search', params.search.trim());
  if (params?.type && params.type !== 'ALL') searchParams.append('type', params.type);
  if (params?.location && params.location.trim()) searchParams.append('location', params.location.trim());
  if (params?.sortBy) searchParams.append('sortBy', params.sortBy);

  const queryString = searchParams.toString();
  const endpoint = `jobs${queryString ? `?${queryString}` : ''}`;

  return fetchAPI(endpoint);
}

export async function getJobById(id: string): Promise<ApiResponse<Job>> {
  return fetchAPI(`jobs/${id}`);
}

export async function getStats(): Promise<ApiResponse<Stats>> {
  return fetchAPI('stats');
}

export async function triggerScrape(
  token: string,
  source?: string
): Promise<ApiResponse<{
  results: unknown[];
  summary: {
    totalFound: number;
    totalAdded: number;
    totalDuplicates: number;
    failed: number;
  };
}>> {
  return fetchAPI('admin/scrape', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(source ? { source } : {}),
  });
}

export async function saveJob(
  jobId: string,
  token: string
): Promise<ApiResponse<SavedJobWithJob>> {
  return fetchAPI('saved-jobs', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ jobId }),
  });
}

export async function getSavedJobs(
  token: string
): Promise<ApiResponse<Job[]>> {
  const response = await fetchAPI<ApiResponse<SavedJobWithJob[]>>('saved-jobs', {
    headers: authHeaders(token),
  });

  return {
    ...response,
    data: response.data.map(savedJob => savedJob.job),
  };
}

export async function getRawSavedJobs(
  token: string
): Promise<ApiResponse<SavedJobWithJob[]>> {
  return fetchAPI('saved-jobs', {
    headers: authHeaders(token),
  });
}

export async function unsaveJob(
  jobId: string,
  token: string
): Promise<ApiResponse<{ removed: boolean }>> {
  return fetchAPI(`saved-jobs/${jobId}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
}

export async function isJobSaved(
  jobId: string,
  token: string
): Promise<boolean> {
  try {
    const response = await fetchAPI<ApiResponse<{ saved: boolean }>>(
      `saved-jobs/check/${jobId}`,
      {
        headers: authHeaders(token),
        skipUnauthorizedEvent: true,
      }
    );

    return response.data.saved;
  } catch {
    return false;
  }
}

export async function checkHealth(): Promise<{ status: string; timestamp: string }> {
  return fetchAPI('health');
}

export async function getApplications(
  token: string,
  params?: { status?: ApplicationStatus; search?: string }
): Promise<ApiResponse<JobApplication[]>> {
  const searchParams = new URLSearchParams();
  if (params?.status) searchParams.append('status', params.status);
  if (params?.search?.trim()) searchParams.append('search', params.search.trim());

  const query = searchParams.toString();
  return fetchAPI(`applications${query ? `?${query}` : ''}`, {
    headers: authHeaders(token),
  });
}

export async function createApplication(
  token: string,
  payload: CreateApplicationPayload
): Promise<ApiResponse<JobApplication>> {
  return fetchAPI('applications', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export async function updateApplication(
  token: string,
  id: number,
  payload: UpdateApplicationPayload
): Promise<ApiResponse<JobApplication>> {
  return fetchAPI(`applications/${id}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export async function deleteApplication(
  token: string,
  id: number
): Promise<ApiResponse<{ removed: boolean }>> {
  return fetchAPI(`applications/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
}

export async function checkApplication(
  token: string,
  jobId: string
): Promise<ApiResponse<{ tracked: boolean; status: ApplicationStatus | null }>> {
  return fetchAPI(`applications/check/${jobId}`, {
    headers: authHeaders(token),
    skipUnauthorizedEvent: true,
  });
}
