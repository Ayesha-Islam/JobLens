import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('src');
const maxLines = 600;
const violations = [];

const rules = [
  {
    dir: 'domain',
    forbid: [/from\s+['"][^'"]*(services|repositories|scrapers|pipeline|controllers|middleware)\//],
  },
  {
    dir: 'scrapers',
    forbid: [/from\s+['"][^'"]*repositories\//, /from\s+['"]@prisma\/client['"]/, /from\s+['"]express['"]/],
  },
  {
    dir: 'pipeline',
    forbid: [/from\s+['"]puppeteer['"]/],
    except: ['enrich.ts'],
  },
];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    if (!entry.isFile() || !/\.(ts|tsx)$/.test(entry.name)) continue;

    const relative = path.relative(root, full);
    const content = fs.readFileSync(full, 'utf8');
    const lineCount = content.split('\n').length;

    if (lineCount > maxLines) {
      violations.push(`${relative}: ${lineCount} lines exceeds ${maxLines}`);
    }

    for (const rule of rules) {
      if (!relative.startsWith(`${rule.dir}${path.sep}`)) continue;
      if (rule.except?.some(name => relative.endsWith(name))) continue;
      for (const pattern of rule.forbid) {
        if (pattern.test(content)) {
          violations.push(`${relative}: forbidden import matching ${pattern}`);
        }
      }
    }
  }
}

walk(root);

if (violations.length > 0) {
  console.error(violations.join('\n'));
  process.exit(1);
}

console.log('Boundary checks passed');
