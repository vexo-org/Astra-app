import { formatDuration, mediaMatchesQuery, normalizeSearch } from '../index';

describe('formatDuration', () => {
  it('formats seconds to m:ss', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(3661)).toBe('1:01:01');
  });

  it('handles invalid input', () => {
    expect(formatDuration(undefined)).toBe('0:00');
    expect(formatDuration(-5)).toBe('0:00');
  });
});

describe('normalizeSearch', () => {
  it('trims and lowercases', () => {
    expect(normalizeSearch('  Hello  ')).toBe('hello');
  });
});

describe('mediaMatchesQuery', () => {
  const item = {
    title: 'The Matrix',
    description: 'A hacker discovers reality.',
    genres: ['Sci-Fi', 'Action'],
    year: 1999,
  };

  it('matches by title', () => {
    expect(mediaMatchesQuery(item, 'matrix')).toBe(true);
  });

  it('matches by genre', () => {
    expect(mediaMatchesQuery(item, 'action')).toBe(true);
  });

  it('matches by year', () => {
    expect(mediaMatchesQuery(item, '1999')).toBe(true);
  });

  it('returns true for empty query', () => {
    expect(mediaMatchesQuery(item, '')).toBe(true);
  });
});