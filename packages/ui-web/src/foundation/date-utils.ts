const monthYearFmt = {
  en: new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }),
  id: new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }),
} as const;

const shortDateFmt = {
  en: new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }),
  id: new Intl.DateTimeFormat("id-ID", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }),
} as const;

const dayMonthFmt = {
  en: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }),
  id: new Intl.DateTimeFormat("id-ID", { month: "short", day: "numeric" }),
} as const;

export function formatIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatMonthYear(d: Date, locale: "en" | "id"): string {
  return monthYearFmt[locale].format(d);
}

export function formatShortDate(d: Date, locale: "en" | "id"): string {
  return shortDateFmt[locale].format(d);
}

export function formatDayRange(
  from: Date,
  to: Date,
  locale: "en" | "id",
): string {
  return `${dayMonthFmt[locale].format(from)} – ${dayMonthFmt[locale].format(to)}`;
}

export function addMonths(d: Date, delta: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + delta, 1);
}

export function subDays(d: Date, days: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - days);
}

export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function isSameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

export function isWithinRange(day: Date, start: Date, end: Date): boolean {
  const t = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
  ).getTime();
  const s = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate(),
  ).getTime();
  const e = new Date(
    end.getFullYear(),
    end.getMonth(),
    end.getDate(),
  ).getTime();
  return t >= s && t <= e;
}

export function getCalendarGrid(month: Date, weekStartsOn: 0 | 1): Date[] {
  const first = startOfMonth(month);
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const startOffset = (first.getDay() - weekStartsOn + 7) % 7;
  const endOffset = (6 - ((last.getDay() - weekStartsOn + 7) % 7)) % 7;
  const start = new Date(
    first.getFullYear(),
    first.getMonth(),
    first.getDate() - startOffset,
  );
  const totalDays = startOffset + last.getDate() + endOffset;
  const days: Date[] = [];
  for (let i = 0; i < totalDays; i++) {
    days.push(
      new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
    );
  }
  return days;
}
