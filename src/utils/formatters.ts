import type { Timestamp } from 'firebase/firestore';

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatCompactCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (Math.abs(safe) >= 1_000_000) {
    return `$${(safe / 1_000_000).toFixed(2)}M`;
  }
  if (Math.abs(safe) >= 1_000) {
    return `$${(safe / 1_000).toFixed(0)}k`;
  }
  return formatCurrency(safe);
}

export function formatSqft(sqft: number): string {
  return `${new Intl.NumberFormat('en-US').format(Math.round(sqft))} sq ft`;
}

export function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts) return 'Pending';
  try {
    const date = ts.toDate();
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  } catch {
    return 'Pending';
  }
}

export function timestampToMillis(ts?: Timestamp | null): number {
  if (!ts) return 0;
  try {
    return ts.toMillis();
  } catch {
    return 0;
  }
}
