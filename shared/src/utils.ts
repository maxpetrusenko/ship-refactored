/**
 * Formats a date as a human-readable relative time string.
 * 
 * @param date - The date to format relative to now
 * @returns A human-readable string like "just now", "5 minutes ago", "in 2 hours", etc.
 */
export function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diffMs = date.getTime() - now.getTime();
  const absDiffMs = Math.abs(diffMs);
  const isPast = diffMs < 0;

  const seconds = Math.floor(absDiffMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  // Less than 60 seconds
  if (seconds < 60) {
    return isPast ? 'just now' : 'just now';
  }

  // Less than 60 minutes
  if (minutes < 60) {
    const unit = minutes === 1 ? 'minute' : 'minutes';
    return isPast ? `${minutes} ${unit} ago` : `in ${minutes} ${unit}`;
  }

  // Less than 24 hours
  if (hours < 24) {
    const unit = hours === 1 ? 'hour' : 'hours';
    return isPast ? `${hours} ${unit} ago` : `in ${hours} ${unit}`;
  }

  // 24 hours or more
  const unit = days === 1 ? 'day' : 'days';
  return isPast ? `${days} ${unit} ago` : `in ${days} ${unit}`;
}
