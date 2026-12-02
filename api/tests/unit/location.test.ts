import { describe, expect, it } from 'vitest';
import { classifyUsEligibility, normalizeLocationKey } from '../../src/lib/location';

describe('classifyUsEligibility', () => {
  it('accepts explicit US locations', () => {
    expect(classifyUsEligibility({ location: 'Remote, USA' })).toEqual({ eligible: true });
    expect(classifyUsEligibility({ location: 'New York, NY' })).toEqual({ eligible: true });
  });

  it('accepts generic remote with a strong US signal in the description', () => {
    expect(
      classifyUsEligibility({
        location: 'Remote',
        title: 'Backend Engineer',
        description: 'This role is remote within the United States.',
      })
    ).toEqual({ eligible: true });
  });

  it('rejects explicit non-US-only locations', () => {
    expect(classifyUsEligibility({ location: 'Pakistan' })).toEqual({
      eligible: false,
      reason: 'non_us_restricted',
    });
    expect(classifyUsEligibility({ location: 'Europe only' })).toEqual({
      eligible: false,
      reason: 'non_us_restricted',
    });
  });

  it('does not treat the India country code IN as Indiana', () => {
    expect(
      classifyUsEligibility({
        location: 'Bengaluru, KA, IN / Bengaluru, Karnataka, IN',
        title: 'Applied AI Engineer',
      })
    ).toEqual({ eligible: false, reason: 'non_us_restricted' });
  });

  it('keeps Indiana, United States eligible', () => {
    expect(
      classifyUsEligibility({ location: 'Indiana, United States' })
    ).toEqual({ eligible: true });
  });

  it('does not treat the pronoun us as a US signal', () => {
    expect(
      classifyUsEligibility({
        location: 'Remote',
        title: 'Software Engineer',
        description: 'Join us to build products for a global team.',
      })
    ).toEqual({ eligible: false, reason: 'missing_us_signal' });
  });

  it('rejects global remote values without a US signal', () => {
    expect(classifyUsEligibility({ location: 'Anywhere in the World' })).toEqual({
      eligible: false,
      reason: 'missing_us_signal',
    });
  });

  it('rejects a US-looking location when the body names a non-US location', () => {
    expect(
      classifyUsEligibility({
        location: 'Remote, USA',
        title: 'Software Engineer',
        description: 'Location: Canada. Remote within Canada only.',
      })
    ).toEqual({ eligible: false, reason: 'non_us_restricted' });
  });
});

describe('normalizeLocationKey', () => {
  it('collapses global remote values to remote', () => {
    expect(normalizeLocationKey('Anywhere in the World')).toBe('remote');
    expect(normalizeLocationKey('Remote, USA')).toBe('remote');
    expect(normalizeLocationKey('WORLDWIDE')).toBe('remote');
  });

  it('keeps specific locations normalized', () => {
    expect(normalizeLocationKey('New York, NY')).toBe('new york, ny');
  });
});
