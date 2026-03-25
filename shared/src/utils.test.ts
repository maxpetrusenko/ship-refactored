import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { formatRelativeTime } from './utils.js';

describe('formatRelativeTime', () => {
  beforeEach(() => {
    // Mock the current time to a fixed date for consistent testing
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-01-15T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should return "just now" for dates less than 60 seconds ago', () => {
    // 30 seconds ago
    const date = new Date('2024-01-15T11:59:30Z');
    expect(formatRelativeTime(date)).toBe('just now');

    // 59 seconds ago
    const date2 = new Date('2024-01-15T11:59:01Z');
    expect(formatRelativeTime(date2)).toBe('just now');

    // 0 seconds ago (exact same time)
    const date3 = new Date('2024-01-15T12:00:00Z');
    expect(formatRelativeTime(date3)).toBe('just now');
  });

  it('should return "X minutes ago" for dates in the past (minutes range)', () => {
    // 1 minute ago (singular)
    const date1 = new Date('2024-01-15T11:59:00Z');
    expect(formatRelativeTime(date1)).toBe('1 minute ago');

    // 5 minutes ago
    const date2 = new Date('2024-01-15T11:55:00Z');
    expect(formatRelativeTime(date2)).toBe('5 minutes ago');

    // 30 minutes ago
    const date3 = new Date('2024-01-15T11:30:00Z');
    expect(formatRelativeTime(date3)).toBe('30 minutes ago');

    // 59 minutes ago
    const date4 = new Date('2024-01-15T11:01:00Z');
    expect(formatRelativeTime(date4)).toBe('59 minutes ago');
  });

  it('should return "X hours ago" for dates in the past (hours range)', () => {
    // 1 hour ago (singular)
    const date1 = new Date('2024-01-15T11:00:00Z');
    expect(formatRelativeTime(date1)).toBe('1 hour ago');

    // 3 hours ago
    const date2 = new Date('2024-01-15T09:00:00Z');
    expect(formatRelativeTime(date2)).toBe('3 hours ago');

    // 12 hours ago
    const date3 = new Date('2024-01-15T00:00:00Z');
    expect(formatRelativeTime(date3)).toBe('12 hours ago');

    // 23 hours ago
    const date4 = new Date('2024-01-14T13:00:00Z');
    expect(formatRelativeTime(date4)).toBe('23 hours ago');
  });

  it('should return "X days ago" for dates in the past (days range)', () => {
    // 1 day ago (singular)
    const date1 = new Date('2024-01-14T12:00:00Z');
    expect(formatRelativeTime(date1)).toBe('1 day ago');

    // 3 days ago
    const date2 = new Date('2024-01-12T12:00:00Z');
    expect(formatRelativeTime(date2)).toBe('3 days ago');

    // 7 days ago
    const date3 = new Date('2024-01-08T12:00:00Z');
    expect(formatRelativeTime(date3)).toBe('7 days ago');

    // 30 days ago
    const date4 = new Date('2023-12-16T12:00:00Z');
    expect(formatRelativeTime(date4)).toBe('30 days ago');
  });

  it('should return "in X minutes" for future dates', () => {
    // In 1 minute (singular)
    const date1 = new Date('2024-01-15T12:01:00Z');
    expect(formatRelativeTime(date1)).toBe('in 1 minute');

    // In 5 minutes
    const date2 = new Date('2024-01-15T12:05:00Z');
    expect(formatRelativeTime(date2)).toBe('in 5 minutes');

    // In 30 minutes
    const date3 = new Date('2024-01-15T12:30:00Z');
    expect(formatRelativeTime(date3)).toBe('in 30 minutes');

    // In 45 minutes
    const date4 = new Date('2024-01-15T12:45:00Z');
    expect(formatRelativeTime(date4)).toBe('in 45 minutes');
  });

  it('should return "in X hours" for future dates (hours range)', () => {
    // In 1 hour (singular)
    const date1 = new Date('2024-01-15T13:00:00Z');
    expect(formatRelativeTime(date1)).toBe('in 1 hour');

    // In 5 hours
    const date2 = new Date('2024-01-15T17:00:00Z');
    expect(formatRelativeTime(date2)).toBe('in 5 hours');

    // In 12 hours
    const date3 = new Date('2024-01-16T00:00:00Z');
    expect(formatRelativeTime(date3)).toBe('in 12 hours');
  });

  it('should return "in X days" for future dates (days range)', () => {
    // In 1 day (singular)
    const date1 = new Date('2024-01-16T12:00:00Z');
    expect(formatRelativeTime(date1)).toBe('in 1 day');

    // In 3 days
    const date2 = new Date('2024-01-18T12:00:00Z');
    expect(formatRelativeTime(date2)).toBe('in 3 days');

    // In 7 days
    const date3 = new Date('2024-01-22T12:00:00Z');
    expect(formatRelativeTime(date3)).toBe('in 7 days');
  });
});
