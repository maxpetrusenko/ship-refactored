import { describe, it, expect } from 'vitest';
import { capitalize } from './string-utils.js';

describe('capitalize', () => {
  it('should capitalize a normal multi-word string', () => {
    expect(capitalize('hello world')).toBe('Hello World');
  });

  it('should return an empty string when given an empty string', () => {
    expect(capitalize('')).toBe('');
  });

  it('should capitalize a single word', () => {
    expect(capitalize('hello')).toBe('Hello');
  });

  it('should handle a string that is already capitalized', () => {
    expect(capitalize('Hello World')).toBe('Hello World');
  });

  it('should handle a string with mixed casing', () => {
    // The function lowercases all letters except the first of each word
    expect(capitalize('hELLO wORLD')).toBe('Hello World');
  });

  it('should preserve multiple spaces between words', () => {
    expect(capitalize('hello  world')).toBe('Hello  World');
  });

  it('should preserve leading and trailing spaces', () => {
    expect(capitalize('  hello world  ')).toBe('  Hello World  ');
  });

  it('should handle strings with special characters', () => {
    expect(capitalize('hello-world')).toBe('Hello-World');
    // Note: apostrophes create word boundaries, so "it's" becomes "It'S"
    expect(capitalize("it's a beautiful day")).toBe("It'S A Beautiful Day");
  });

  it('should handle strings with numbers', () => {
    expect(capitalize('hello123 world456')).toBe('Hello123 World456');
  });

  it('should handle all uppercase strings', () => {
    expect(capitalize('HELLO WORLD')).toBe('Hello World');
  });

  it('should handle single character strings', () => {
    expect(capitalize('a')).toBe('A');
    expect(capitalize('A')).toBe('A');
  });

  it('should handle strings with only spaces', () => {
    expect(capitalize('   ')).toBe('   ');
  });
});
