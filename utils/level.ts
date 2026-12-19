/** Niveles de NURSI: xp necesario para alcanzar el nivel L = 50 × (L−1) × L. */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return 50 * (level - 1) * level;
}

export function levelForXp(xp: number): number {
  const safe = Math.max(0, Math.floor(xp));
  let level = 1;
  while (xpForLevel(level + 1) <= safe && level < 99) level += 1;
  return level;
}

export function levelProgress(xp: number): { level: number; current: number; next: number; percent: number; remaining: number } {
  const level = levelForXp(xp);
  const floor = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const span = Math.max(1, next - floor);
  const current = Math.max(0, xp - floor);
  return {
    level,
    current,
    next,
    percent: Math.min(100, Math.round((current / span) * 100)),
    remaining: Math.max(0, next - xp),
  };
}

export function titleForLevel(level: number): string {
  if (level <= 2) return 'Semilla de cuidado';
  if (level <= 4) return 'Aprendiz en formación';
  if (level <= 6) return 'Enfermería en práctica';
  if (level <= 8) return 'Enfermería experta';
  if (level <= 11) return 'Referente clínico';
  return 'Leyenda del cuidado';
}
