import { describe, expect, it } from 'vitest';
import {
  ScrapeInProgressError,
  getScrapeLock,
  withScrapeLock,
} from '../../src/scrapers/lock';

describe('withScrapeLock', () => {
  it('runs the task and releases the lock afterwards', async () => {
    const result = await withScrapeLock('test', async () => 'done');

    expect(result).toBe('done');
    expect(getScrapeLock().running).toBe(false);
    expect(getScrapeLock().source).toBeNull();
  });

  it('rejects a concurrent run while the lock is held', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const first = withScrapeLock('first', async () => {
      await gate;
      return 'first';
    });

    expect(getScrapeLock().running).toBe(true);
    expect(getScrapeLock().source).toBe('first');

    await expect(withScrapeLock('second', async () => 'second')).rejects.toBeInstanceOf(
      ScrapeInProgressError
    );

    release();
    expect(await first).toBe('first');
    expect(getScrapeLock().running).toBe(false);
  });

  it('releases the lock when the task throws', async () => {
    await expect(
      withScrapeLock('failing', async () => {
        throw new Error('boom');
      })
    ).rejects.toThrow('boom');

    expect(getScrapeLock().running).toBe(false);
  });
});
