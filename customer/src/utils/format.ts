import { env } from "../config/env";

export function formatCurrency(
  amount: number,
  currency = env.settings.currency
): string {
  return new Intl.NumberFormat(env.settings.locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat(
    env.settings.locale
  ).format(value);
}

export function formatCompactNumber(
  value: number
): string {
  return new Intl.NumberFormat(env.settings.locale, {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatDate(
  value: string | Date | null
): string {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(env.settings.locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(
  value: string | Date | null
): string {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(env.settings.locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatRelativeTime(
  value: string | Date
): string {
  const timestamp = new Date(value).getTime();

  if (!Number.isFinite(timestamp)) return "—";

  const seconds = Math.round(
    (timestamp - Date.now()) / 1000
  );

  const absolute = Math.abs(seconds);

  const formatter = new Intl.RelativeTimeFormat(
    env.settings.locale,
    { numeric: "auto" }
  );

  if (absolute < 10) return "Just now";

  if (absolute < 60) {
    return formatter.format(seconds, "second");
  }

  if (absolute < 3600) {
    return formatter.format(
      Math.round(seconds / 60),
      "minute"
    );
  }

  if (absolute < 86400) {
    return formatter.format(
      Math.round(seconds / 3600),
      "hour"
    );
  }

  if (absolute < 604800) {
    return formatter.format(
      Math.round(seconds / 86400),
      "day"
    );
  }

  return formatDate(value);
}

export function formatDuration(
  milliseconds: number | null
): string {
  if (
    milliseconds === null ||
    !Number.isFinite(milliseconds) ||
    milliseconds < 0
  ) {
    return "—";
  }

  if (milliseconds < 1000) {
    return `${Math.round(milliseconds)} ms`;
  }

  const seconds = Math.floor(milliseconds / 1000);

  if (seconds < 60) {
    return `${(milliseconds / 1000).toFixed(1)}s`;
  }

  const minutes = Math.floor(seconds / 60);

  if (minutes < 60) {
    return `${minutes}m ${seconds % 60}s`;
  }

  const hours = Math.floor(minutes / 60);

  return `${hours}h ${minutes % 60}m`;
}

export function calculateDiscountPercentage(
  price: number,
  originalPrice: number | null
): number {
  if (
    !Number.isFinite(price) ||
    originalPrice === null ||
    !Number.isFinite(originalPrice) ||
    price < 0 ||
    originalPrice <= 0 ||
    price >= originalPrice
  ) {
    return 0;
  }

  return Math.round(
    ((originalPrice - price) / originalPrice) * 100
  );
}

export function formatRating(rating: number): string {
  if (!Number.isFinite(rating)) return "0.0";

  return Math.max(0, Math.min(5, rating)).toFixed(1);
}

export function formatStatus(status: string): string {
  return status
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word.charAt(0).toUpperCase())
      .join("") || "U"
  );
}

export function truncateText(
  value: string,
  maxLength = 100
): string {
  if (maxLength <= 0) return "";

  if (value.length <= maxLength) return value;

  return `${value.slice(0, maxLength - 1).trimEnd()}…`;
}

export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");

  if (digits.length <= 4) return "****";

  return `${"*".repeat(digits.length - 4)}${digits.slice(-4)}`;
}