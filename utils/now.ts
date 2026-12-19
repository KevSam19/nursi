import { useEffect, useState } from 'react';

export const NOW_TIMEZONE = 'America/Mexico_City';

const fmt = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: NOW_TIMEZONE,
});

type NowParts = { weekday: string; day: string; month: string; year: string; hour: string; minute: string };

export function getNowParts(date: Date = new Date()): NowParts {
  const map: Record<string, string> = {};
  for (const part of fmt.formatToParts(date)) map[part.type] = part.value;
  return {
    weekday: map.weekday ?? '',
    day: map.day ?? '',
    month: map.month ?? '',
    year: map.year ?? '',
    hour: map.hour ?? '',
    minute: map.minute ?? '',
  };
}

/** Ahora: Saturday, 19 December 2026, 05:20 (America/Mexico_City) */
export function nowText(date: Date = new Date()): string {
  const p = getNowParts(date);
  return `Now: ${p.weekday}, ${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute} (${NOW_TIMEZONE})`;
}

/** Fecha corta: Saturday, 19 December 2026 */
export function nowDateText(date: Date = new Date()): string {
  const p = getNowParts(date);
  return `${p.weekday}, ${p.day} ${p.month} ${p.year}`;
}

/** Reloj vivo que se actualiza cada minuto. */
export function useNowClock(): string {
  const [text, setText] = useState(() => nowText());
  useEffect(() => {
    const id = setInterval(() => setText(nowText()), 30_000);
    return () => clearInterval(id);
  }, []);
  return text;
}