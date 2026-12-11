// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import { formatCalendarDate, isValidDateOfBirth } from '../../shared/dateOfBirth';

afterEach(() => vi.unstubAllEnvs());

it.each([
  { timezone: 'America/Toronto', instant: '2025-01-01T04:59:00Z', today: '2024-12-31', tomorrow: '2025-01-01' },
  { timezone: 'Asia/Tokyo', instant: '2024-12-31T15:01:00Z', today: '2025-01-01', tomorrow: '2025-01-02' },
])('preserves local calendar dates near midnight in $timezone', ({ timezone, instant, today, tomorrow }) => {
  vi.stubEnv('TZ', timezone);
  const now = new Date(instant);

  expect(formatCalendarDate(now)).toBe(today);
  expect(formatCalendarDate(new Date(2000, 1, 29))).toBe('2000-02-29');
  expect(isValidDateOfBirth(today, now)).toBe(true);
  expect(isValidDateOfBirth(tomorrow, now)).toBe(false);
});

it('accepts actual calendar dates in YYYY-MM-DD format', () => {
  const today = new Date(2025, 0, 1);

  expect(isValidDateOfBirth('2000-02-29', today)).toBe(true);
  expect(isValidDateOfBirth('1900-02-29', today)).toBe(false);
  expect(isValidDateOfBirth('2024-04-31', today)).toBe(false);
  expect(isValidDateOfBirth('2024-2-09', today)).toBe(false);
});
