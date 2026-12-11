import { cleanHtml as cleanHtmlShared } from '../lib/html';
import { cleanDescription } from '../pipeline/description';
export { cleanDescription };
import { isSafeJobUrl } from '../lib/url-safety';
import { parseSalary } from '../lib/salary';
import { classifyUsEligibility } from '../lib/location';
import type { Job, ScraperJobType, ExperienceLevel } from '../domain/job';
import { normalizeJobType, inferJobType } from '../domain/job-type';

export function isUSOrRemoteJob(location: string, description = ''): boolean {
  return classifyUsEligibility({ location, description }).eligible;
}

export function cleanHtml(raw: string): string {
  return cleanHtmlShared(raw);
}

const NON_TECH_TITLE_RE = new RegExp(
  [
    '\\b(teacher|tutor|professor|lecturer|nurse|physician|therapist|clinician|pharmacist|dentist|veterinarian)\\b',
    '\\b(cleaner|housekeeper|janitor|custodian|driver|warehouse|forklift|courier|security guard)\\b',
    '\\b(paralegal|attorney|lawyer|solicitor|legal counsel|notary)\\b',
    '\\b(accountant|bookkeeper|payroll|auditor|tax preparer)\\b',
    '\\b(recruiter|talent acquisition|sourcer)\\b',
    '\\b(executive assistant|administrative assistant|virtual assistant|personal assistant|receptionist|office manager|front desk)\\b',
    '\\b(social media|copywriter|content writer|blogger|influencer)\\b',
    '\\b(sales|account executive|business development|customer success|customer service|call center|help desk|support agent)\\b',
    '\\b(data entry|transcription|typist|merchandiser|barista|chef|bartender)\\b',
    '\\b(specialty representative|pharmaceutical|clinical|patient|medical billing)\\b',
    '\\b(elementary|kindergarten|high school|preschool)\\b',
    '\\b(product manager|project manager|program manager|scrum master|business analyst)\\b',
  ].join('|'),
  'i'
);

const TECH_TITLE_RE = new RegExp(
  [
    '\\b(software|swe|sde|engineer|engineering|developer|devops|programmer|programming|coder)\\b',
    '\\b(sre|site reliability|platform|infrastructure|architect|systems|sysadmin|system administrator|network|database|dba)\\b',
    '\\b(backend|back[\\s-]?end|frontend|front[\\s-]?end|full[\\s-]?stack|fullstack|middleware|api)\\b',
    '\\b(qa|quality assurance|test automation|sdet|automation engineer)\\b',
    '\\b(security|cyber|cybersecurity|infosec|appsec|penetration|threat intelligence|incident response|soc analyst|forensics)\\b',
    '\\b(data|machine learning|deep learning|artificial intelligence|ml|ai|llm|nlp|computer vision)\\b',
    '\\b(cloud|aws|azure|gcp|kubernetes)\\b',
    '\\b(mobile|ios|android|web|technical|computer|embedded|firmware|robotics)\\b',
    '\\b(blockchain|web3|smart contract|game|unity|unreal|graphics|rendering)\\b',
  ].join('|'),
  'i'
);

export function isTechJob(title: string): boolean {
  const value = title.trim().toLowerCase();
  if (!value) return false;
  if (NON_TECH_TITLE_RE.test(value)) return false;
  return TECH_TITLE_RE.test(value);
}

function inferExperienceLevel(title: string, description: string): ExperienceLevel {
  const t = `${title} ${description}`.toLowerCase();
  if (/\b(vp|vice president|chief|cto|ceo|head of)\b/.test(t)) return 'EXECUTIVE';
  if (/\b(lead|principal|staff|architect)\b/.test(t)) return 'LEAD';
  if (/\b(senior|sr\.?)\b/.test(t)) return 'SENIOR';
  if (/\b(mid|intermediate|ii)\b/.test(t)) return 'MID';
  if (/\b(junior|jr\.?|entry[\s-]?level|new grad|graduate)\b/.test(t)) return 'JUNIOR';
  return 'UNKNOWN';
}

export function extractTechStack(text: string): string[] {
  const TECH = [
    'React', 'Vue', 'Angular', 'Next.js', 'Nuxt', 'Svelte',
    'Node.js', 'Express', 'NestJS', 'Django', 'Flask', 'FastAPI',
    'Spring', 'Laravel', 'Rails', 'Ruby on Rails',
    'TypeScript', 'JavaScript', 'Python', 'Go', 'Rust', 'Java',
    'Kotlin', 'Swift', 'C#', 'C\\+\\+', 'PHP', 'Scala', 'Elixir',
    'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Elasticsearch',
    'GraphQL', 'REST', 'gRPC',
    'AWS', 'GCP', 'Azure', 'Docker', 'Kubernetes', 'Terraform',
    'GitHub', 'GitLab', 'CI/CD',
    'Machine Learning', 'TensorFlow', 'PyTorch', 'LLM', 'OpenAI',
    'Figma', 'Tailwind', 'SASS',
  ];
  const found = new Set<string>();
  for (const kw of TECH) {
    if (new RegExp(`\\b${kw}\\b`, 'i').test(text)) found.add(kw.replace(/\\\+/g, '+'));
  }
  return Array.from(found);
}

export function extractBulletSection(text: string, headings: string[]): string[] {
  const pattern = headings.map(h => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const regex = new RegExp(`(?:${pattern})[:\\s]*\\n((?:[\\s\\S]*?))(?:\\n\\n|\\n\\s*[A-Z][A-Za-z\\s]+:|$)`, 'i');
  const match = regex.exec(text);
  if (!match) return [];
  return match[1]
    .split('\n')
    .map(l => l.replace(/^[-•*◦▸►·]\s*/, '').trim())
    .filter(l => l.length > 10);
}

function extractBenefits(text: string): string[] {
  return extractBulletSection(text, ['Benefits', 'Perks', 'What we offer', 'We offer', 'Compensation & Benefits']);
}

function cleanSalary(raw: string): string {
  if (!raw) return '';
  const cleaned = raw.replace(/\s+/g, ' ').replace(/\n/g, ' ').trim();
  if (!/[\d$\u20ac\u00a3\u00a5\u20b9]/.test(cleaned)) return '';
  return cleaned;
}

export function extractSalaryFromText(text: string): string {
  if (!text) return '';

  const lines = text.split('\n').filter(line =>
    /salary|compensation|pay range|per year|per hour|\/year|\/yr|\/hour|\/hr|annum/i.test(line)
  );

  for (const line of lines) {
    const match = line.match(
      /(?:[$€£₹]\s?[\d,.]+(?:\s?[kKmM])?(?:\s?[-–—]\s?[$€£₹]?\s?[\d,.]+(?:\s?[kKmM])?)?(?:\s?(?:\/|per\s)\s?(?:hour|hr|year|yr|annum|month|mo))?)/i
    );
    if (match) return match[0].trim();
  }

  return '';
}

function makeJobId(url: string, title: string, company: string): string {
  const str = `${url}|${title}|${company}`.toLowerCase();
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(36).padStart(8, '0');
}

export function standardizePostedDate(raw: string | undefined, fallback: Date = new Date()): string {
  if (!raw || raw.trim() === '') return fallback.toISOString();
  if (!isNaN(Date.parse(raw))) return new Date(raw).toISOString();

  const lower = raw.toLowerCase().trim();
  if (lower === 'new' || lower === 'today') return fallback.toISOString();
  if (lower === 'yesterday') {
    const d = new Date(fallback); d.setDate(d.getDate() - 1); return d.toISOString();
  }
  const ago = lower.match(/(\d+)\s*(second|minute|hour|day|week|month|year)s?\s*ago/);
  if (ago) {
    const v = parseInt(ago[1], 10);
    const d = new Date(fallback);
    switch (ago[2]) {
      case 'second': d.setSeconds(d.getSeconds() - v); break;
      case 'minute': d.setMinutes(d.getMinutes() - v); break;
      case 'hour': d.setHours(d.getHours() - v); break;
      case 'day': d.setDate(d.getDate() - v); break;
      case 'week': d.setDate(d.getDate() - v * 7); break;
      case 'month': d.setMonth(d.getMonth() - v); break;
      case 'year': d.setFullYear(d.getFullYear() - v); break;
    }
    return d.toISOString();
  }
  return fallback.toISOString();
}

export function buildJob(raw: {
  title: string;
  company: string;
  companyLogo?: string | undefined;
  location?: string;
  salary?: string | undefined;
  jobType?: string;
  description?: string;
  postedDate?: string;
  url: string;
  source: string;
  categories?: string[];
}): Job | null {
  const title = cleanHtml(raw.title).trim();
  const company = cleanHtml(raw.company).trim();
  if (!title || !company || !raw.url || !isSafeJobUrl(raw.url)) return null;
  if (!isTechJob(title)) return null;

  const description = cleanDescription(cleanHtml(raw.description || ''));
  const salary = cleanSalary(raw.salary || '');
  const parsedSalary = parseSalary(salary);
  const fullText = `${title} ${raw.jobType || ''} ${description}`;
  const jobType = normalizeJobType(raw.jobType) ?? inferJobType(fullText);
  const location = cleanHtml(raw.location || 'Remote').trim() || 'Remote';

  return {
    id: makeJobId(raw.url, title, company),
    title,
    company,
    companyLogo: raw.companyLogo,
    location,
    isRemote: /remote|anywhere|worldwide|distributed/i.test(location),
    salary,
    salaryMin: parsedSalary.min,
    salaryMax: parsedSalary.max,
    salaryCurrency: parsedSalary.currency,
    salaryPeriod: parsedSalary.period,
    jobType,
    experienceLevel: inferExperienceLevel(title, description),
    categories: raw.categories || [],
    description,
    requirements: extractBulletSection(description, ['Requirements', 'Qualifications', 'What you need', 'Must have', 'Skills required', 'What we look for', 'What You will Bring']),
    responsibilities: extractBulletSection(description, ['Responsibilities', 'What you will do', 'You will', 'Role', 'The role']),
    techStack: extractTechStack(description),
    benefits: extractBenefits(description),
    url: raw.url,
    source: raw.source,
    postedAt: standardizePostedDate(raw.postedDate),
    scrapedAt: new Date().toISOString(),
    isActive: true,
  };
}
