import { db } from '../lib/prisma';
import { cleanHtml, finalizeDescription } from '../lib/html';

const BATCH_SIZE = 100;
const SLEEP_MS = 200;

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function normalizeJobDescription(raw: string | null | undefined): string | null {
  if (!raw) return null;

  const cleaned = finalizeDescription(cleanHtml(raw));

  return cleaned || null;
}

async function main() {
  let cursor: string | undefined;
  let scanned = 0;
  let updated = 0;
  let unchanged = 0;

  console.log('Starting description backfill...');

  while (true) {
    const rows = await db.job.findMany({
      take: BATCH_SIZE,
      ...(cursor
        ? {
            skip: 1,
            cursor: { id: cursor },
          }
        : {}),
      orderBy: { id: 'asc' },
      select: {
        id: true,
        position: true,
        company: true,
        description: true,
      },
    });

    if (rows.length === 0) break;

    for (const row of rows) {
      scanned++;

      if (!row.description) {
        unchanged++;
        continue;
      }

      const cleaned = normalizeJobDescription(row.description);

      if (cleaned !== row.description) {
        await db.job.update({
          where: { id: row.id },
          data: { description: cleaned },
        });

        updated++;
        console.log(`Cleaned: ${row.position} @ ${row.company}`);
      } else {
        unchanged++;
      }
    }

    cursor = rows[rows.length - 1].id;

    console.log(`Progress: scanned=${scanned}, updated=${updated}, unchanged=${unchanged}`);

    await sleep(SLEEP_MS);
  }

  console.log(`Done. scanned=${scanned}, updated=${updated}, unchanged=${unchanged}`);
}

main()
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });