import { useEffect, useState } from 'react';

export const NOW_TIMEZONE = 'America/Mexico_City';

type NowParts = { weekday: string; day: string; month: string; year: string; hour: string; minute: string };

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

let cachedFmt: Intl.DateTimeFormat | null = null;

function getFmt(): Intl.DateTimeFormat | null {
  if (cachedFmt) return cachedFmt;
  try {
    cachedFmt = new Intl.DateTimeFormat('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: NOW_TIMEZONE,
    });
    return cachedFmt;
  } catch {
    return null;
  }
}

function localParts(date: Date): NowParts {
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    weekday: WEEKDAYS[date.getDay()] ?? '',
    day: String(date.getDate()),
    month: MONTHS[date.getMonth()] ?? '',
    year: String(date.getFullYear()),
    hour: pad(date.getHours()),
    minute: pad(date.getMinutes()),
  };
}

export function getNowParts(date: Date = new Date()): NowParts {
  try {
    const fmt = getFmt();
    if (fmt && typeof fmt.formatToParts === 'function') {
      const map: Record<string, string> = {};
      for (const part of fmt.formatToParts(date)) map[part.type] = part.value;
      if (map.weekday && map.day && map.month && map.year) {
        let hour = map.hour ?? '00';
        if (hour === '24') hour = '00';
        return {
          weekday: map.weekday,
          day: map.day,
          month: map.month,
          year: map.year,
          hour,
          minute: map.minute ?? '00',
        };
      }
    }
    if (fmt) {
      // Fallback: "Saturday 19 December 2026 at 05:37"
      const m = fmt.format(date).match(/^(\w+) (\d+) (\w+) (\d+)(?: at)?[ ,]+(\d{1,2}):(\d{2})/);
      if (m) {
        return {
          weekday: m[1],
          day: m[2],
          month: m[3],
          year: m[4],
          hour: String(m[5]).padStart(2, '0'),
          minute: m[6],
        };
      }
    }
  } catch {
    // Nunca romper la app por el reloj: seguir con la hora local del teléfono.
  }
  return localParts(date);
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

/** Reloj vivo que se actualiza cada 30 segundos. Nunca lanza. */
export function useNowClock(): string {
  const [text, setText] = useState(() => {
    try {
      return nowText();
    } catch {
      return '';
    }
  });
  useEffect(() => {
    const id = setInterval(() => {
      try {
        setText(nowText());
      } catch {
        // ignorar: el reloj nunca debe tumbar la pantalla
      }
    }, 30_000);
    return () => clearInterval(id);
  }, []);
  return text;
}
