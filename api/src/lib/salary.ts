export type SalaryPeriod = 'YEAR' | 'MONTH' | 'DAY' | 'HOUR' | 'UNKNOWN';
export type SalaryCurrency = 'USD' | 'EUR' | 'GBP' | 'INR' | 'UNKNOWN';

export interface ParsedSalary {
  min?: number;
  max?: number;
  currency: SalaryCurrency;
  period: SalaryPeriod;
}

function detectCurrency(text: string): SalaryCurrency {
  if (/usd|\$/.test(text)) return 'USD';
  if (/eur|€/.test(text)) return 'EUR';
  if (/gbp|£/.test(text)) return 'GBP';
  if (/inr|₹/.test(text)) return 'INR';
  return 'UNKNOWN';
}

function detectPeriod(text: string): SalaryPeriod {
  if (/\/\s*(hr|hour)|hourly|per\s+hour/.test(text)) return 'HOUR';
  if (/\/\s*(day|daily)|per\s+day|daily/.test(text)) return 'DAY';
  if (/\/\s*(mo|month)|monthly|per\s+month/.test(text)) return 'MONTH';
  if (/\/\s*(yr|year)|annual|annually|per\s+year|per\s+annum/.test(text)) return 'YEAR';
  return 'UNKNOWN';
}

export function parseSalary(raw: string | null | undefined): ParsedSalary {
  const text = (raw ?? '').trim();
  if (!text) return { currency: 'UNKNOWN', period: 'UNKNOWN' };

  const lower = text.toLowerCase();
  const currency = detectCurrency(lower);
  let period = detectPeriod(lower);

  const normalized = text.replace(/(\d+),(\d)(\s*[kKmM]\b)/g, '$1.$2$3');

  const matches = Array.from(
    normalized.matchAll(
      /(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*([kKmM])?/g
    )
  );

  const values = matches
    .map(match => {
      const rawValue = Number.parseFloat(match[1].replace(/,/g, ''));
      const suffix = match[2]?.toLowerCase();
      const multiplier = suffix === 'k' ? 1000 : suffix === 'm' ? 1_000_000 : 1;
      return Math.round(rawValue * multiplier);
    })
    .filter(value => Number.isFinite(value) && value > 0);

  if (values.length === 0) return { currency, period };

  let min = values[0];
  let max = values.length > 1 ? values[1] : undefined;

  if (max !== undefined && max < min) {
    [min, max] = [max, min];
  }

  if (period === 'UNKNOWN' && min >= 1000) {
    period = 'YEAR';
  }

  return { min, max, currency, period };
}
