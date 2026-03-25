/**
 * Capitalizes the first letter of each word in a string.
 * 
 * @param str - The string to capitalize
 * @returns A new string with the first letter of each word capitalized
 * 
 * @example
 * capitalize('hello world') // 'Hello World'
 * capitalize('HELLO WORLD') // 'Hello World'
 * capitalize('hello  world') // 'Hello  World' (preserves multiple spaces)
 * capitalize('') // ''
 * capitalize('  hello  ') // '  Hello  ' (preserves leading/trailing spaces)
 */
export function capitalize(str: string): string {
  // Return early for empty strings (preserves original falsy behavior)
  if (!str) {
    return str;
  }

  // Helper to transform each regex match: uppercase the first character,
  // lowercase the remainder of the word.
  const transform = (_match: string, first: string, rest: string) =>
    first.toUpperCase() + rest.toLowerCase();

  return str.replace(/\b(\w)(\w*)/g, transform);
}
