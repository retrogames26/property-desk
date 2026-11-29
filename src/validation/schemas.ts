import type { PropertyImageKey, PropertyType, VisitStatus } from '../types';

export const PROPERTY_TYPES: readonly PropertyType[] = [
  'Manor',
  'Townhouse',
  'Foundry Loft',
  'Abbey Estate',
  'Commercial',
];

export const IMAGE_KEYS: readonly PropertyImageKey[] = ['manor', 'townhouse', 'loft', 'abbey'];

export const VISIT_STATUSES: readonly VisitStatus[] = [
  'pending',
  'confirmed',
  'completed',
  'cancelled',
];

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export const LIMITS = {
  NAME_MIN: 2,
  NAME_MAX: 120,
  EMAIL_MAX: 200,
  PHONE_MIN: 3,
  PHONE_MAX: 40,
  AGENCY_MAX: 140,
  PROPERTY_NAME_MIN: 2,
  PROPERTY_NAME_MAX: 140,
  ADDRESS_MIN: 4,
  ADDRESS_MAX: 200,
  REQUIREMENTS_MAX: 1000,
  NOTES_MAX: 1000,
  PRICE_MAX: 1_000_000_000,
  DURATION_MIN: 15,
  DURATION_MAX: 240,
  DATE_REGEX: /^\d{4}-\d{2}-\d{2}$/,
  TIME_REGEX: /^\d{2}:\d{2}$/,
  UNAVAILABLE_DATES_MAX: 60,
  ASSIGNED_AGENT_EMAILS_MAX: 10,
} as const;

export const PROPERTY_IMAGE_ASSETS: Record<
  PropertyImageKey,
  { src: string; label: string }
> = {
  manor: {
    src: '/src/assets/images/gothic_manor_facade_1795963953890.jpg',
    label: 'Neo-Gothic Manor',
  },
  townhouse: {
    src: '/src/assets/images/gothic_townhouse_row_1795963954386.jpg',
    label: 'Victorian Rowhouse',
  },
  loft: {
    src: '/src/assets/images/gothic_warehouse_loft_1795963954301.jpg',
    label: 'Gothic Foundry Loft',
  },
  abbey: {
    src: '/src/assets/images/gothic_abbey_estate_1795963954504.jpg',
    label: 'Country Abbey Estate',
  },
};

export function clampText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase().slice(0, LIMITS.EMAIL_MAX);
}
