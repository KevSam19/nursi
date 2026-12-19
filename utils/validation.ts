export class ValidationError extends Error {
  readonly field?: string;
  constructor(message: string, field?: string) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
  }
}

export function parseNumber(raw: string, field: string): number {
  const normalized = raw.replace(',', '.').trim();
  if (normalized === '') throw new ValidationError(`Escribe un valor en "${field}".`, field);
  if (!/^-?\d*\.?\d+$/.test(normalized)) throw new ValidationError(`"${field}" debe ser un número.`, field);
  const value = Number(normalized);
  if (!Number.isFinite(value)) throw new ValidationError(`"${field}" no es un número válido.`, field);
  return value;
}

export function requirePositive(value: number, field: string): number {
  if (!Number.isFinite(value)) throw new ValidationError(`"${field}" no es válido.`, field);
  if (value <= 0) throw new ValidationError(`"${field}" debe ser mayor que cero.`, field);
  return value;
}

export function requireRange(value: number, min: number, max: number, field: string): number {
  if (!Number.isFinite(value)) throw new ValidationError(`"${field}" no es válido.`, field);
  if (value < min || value > max) {
    throw new ValidationError(`"${field}" debe estar entre ${min} y ${max}.`, field);
  }
  return value;
}

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function isBlank(value: string | null | undefined): boolean {
  return !value || value.trim().length === 0;
}
