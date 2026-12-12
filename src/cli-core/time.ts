function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Return the local IANA time zone name (e.g. "America/Los_Angeles"), or "local" if unavailable.
 */
export function getLocalTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "local";
}

/**
 * Format a Date as an ISO-8601 timestamp in local time with explicit UTC offset
 * (e.g. "2026-12-11T22:30:46-08:00"), never UTC "Z".
 */
export function formatLocalTimestamp(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  const seconds = pad2(date.getSeconds());

  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absOffset = Math.abs(offsetMinutes);
  const offsetHours = pad2(Math.floor(absOffset / 60));
  const offsetMins = pad2(absOffset % 60);

  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}${sign}${offsetHours}:${offsetMins}`;
}
