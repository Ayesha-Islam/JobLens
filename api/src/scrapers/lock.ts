let running = false;
let startedAt: Date | null = null;
let runningSource: string | null = null;

export interface ScrapeLockState {
  running: boolean;
  startedAt: Date | null;
  source: string | null;
}

export function getScrapeLock(): ScrapeLockState {
  return { running, startedAt, source: runningSource };
}

export async function withScrapeLock<T>(
  source: string,
  task: () => Promise<T>
): Promise<T> {
  if (running) {
    throw new ScrapeInProgressError(runningSource ?? source);
  }

  running = true;
  startedAt = new Date();
  runningSource = source;

  try {
    return await task();
  } finally {
    running = false;
    startedAt = null;
    runningSource = null;
  }
}

export class ScrapeInProgressError extends Error {
  constructor(source: string) {
    super(`A scrape is already running (${source}). Try again when it finishes.`);
    this.name = 'ScrapeInProgressError';
  }
}
