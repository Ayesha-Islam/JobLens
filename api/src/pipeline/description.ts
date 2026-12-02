import { finalizeDescription } from '../lib/html';

function removeEmoji(text: string): string {
  if (!text) return '';
  return text
    .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, ' ')
    .replace(/[\u{1F300}-\u{1F9FF}]/gu, ' ')
    .replace(/[\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/[\u{2300}-\u{23FF}]/gu, ' ')
    .replace(/[\u{1F004}-\u{1F0CF}]/gu, ' ')


    .replace(/[\u{E000}-\u{F8FF}]/gu, ' ')
    .replace(/  +/g, ' ')
    .trim();
}

const NOISE_STANDALONE_LINE_RE = /^(x|f|in|share|tweet|post|email this|print|copy link|share this job|follow us|share on (x|facebook|linkedin|twitter))$/i;

function normalizeWhitespace(text: string): string {
  return text.replace(/[\u00A0\u200B\u200C\u200D\u2028\u2029\uFEFF]/g, ' ');
}

export function cleanDescription(text: string): string {
  if (!text) return '';

  const noiseLinePatterns: RegExp[] = [
    /^people also viewed$/i,
    /^similar jobs$/i,
    /^you may also like$/i,
    /^related jobs$/i,
    /^recommended jobs$/i,
    /^more jobs like this$/i,
    /^other jobs at .+/i,
    /^jobs at this company$/i,
    /^company profile$/i,
    /^apply now$/i,
    /^apply for this job$/i,
    /^save job$/i,
    /^email this job$/i,
    /^share this job$/i,
    /^report this job$/i,
    /^follow company$/i,
    /^get job alerts$/i,
    /^create (a )?job alert$/i,
    /^sign up.{0,30}job alerts/i,
    /^please let .+ know you found/i,
    /^support us so we can keep/i,
    /^promoted$/i,
    /^sponsored$/i,
    /^advertisement$/i,
    /^about the advertiser$/i,
    /^learn the skills employers are hiring for/i,
    /^enhance your skills with courses/i,
    /^join remote ok/i,
    /^log in general frontpage/i,
    /^privacy policy$/i,
    /^terms of service$/i,
  ];

  const normalizedText = normalizeWhitespace(text);
  const rawLines = normalizedText.split('\n');

  const cutIndex = rawLines.findIndex(line => {
    const trimmed = line.trim();
    return trimmed.length > 0 && noiseLinePatterns.some(re => re.test(trimmed));
  });
  const trailingTrimmed = cutIndex !== -1 ? rawLines.slice(0, cutIndex) : rawLines;

  const startIndex = trailingTrimmed.findIndex((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return false;
    if (index === 0 && !/^(home|general|jobs|close|menu|breadcrumb)$/i.test(trimmed)) return true;
    return /^(about the role|about this role|the role|responsibilities|requirements|qualifications|what you('|’)ll do|what you will do|job description|description)$/i.test(trimmed)
      || /\b(we are looking|we're looking|you will|responsibilities include|requirements include)\b/i.test(trimmed);
  });
  const withinContent = startIndex > 0 ? trailingTrimmed.slice(startIndex) : trailingTrimmed;

  const trimmedLines = withinContent
    .map(line => removeEmoji(line).trim())
    .filter(line => !NOISE_STANDALONE_LINE_RE.test(line));

  const collapsedLines: string[] = [];
  let lastWasBlank = true;
  for (const line of trimmedLines) {
    const isBlank = line.length === 0;
    if (isBlank && lastWasBlank) continue;
    collapsedLines.push(line);
    lastWasBlank = isBlank;
  }
  while (collapsedLines.length > 0 && collapsedLines[collapsedLines.length - 1] === '') {
    collapsedLines.pop();
  }

  return finalizeDescription(
    collapsedLines
      .join('\n')
      .replace(/[ \t]+/g, ' ')
      .trim()
  );
}

export function getDescriptionParagraphs(text: string): string[] {
  const cleaned = cleanDescription(text);
  if (!cleaned) return [];

  return cleaned
    .split(/\n{2,}/)
    .map(p => p.trim())
    .filter(Boolean);
}


export function getDescriptionPreview(text: string): string {
  return cleanDescription(text).replace(/\n+/g, ' ').replace(/ +/g, ' ').trim();
}
