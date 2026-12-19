import { ValidationError, requirePositive, requireRange, roundTo } from '../../utils/validation';

export type DripInput = { volumeMl: number; timeMin: number; factor: number };
export type DripOutput = { dropsPerMin: number; dropsPerMinRounded: number; mlPerHour: number; mlPerMin: number };

/**
 * Gotas por minuto = (Volumen en mL x Factor de goteo) / Tiempo en minutos.
 * Factor: 20 gotas/mL macrogotero habitual en México, 60 microgotas/mL microgotero.
 */
export function dripRate({ volumeMl, timeMin, factor }: DripInput): DripOutput {
  requirePositive(volumeMl, 'Volumen');
  requirePositive(timeMin, 'Tiempo');
  requirePositive(factor, 'Factor de goteo');
  const dropsPerMin = (volumeMl * factor) / timeMin;
  return {
    dropsPerMin: roundTo(dropsPerMin, 2),
    dropsPerMinRounded: Math.round(dropsPerMin),
    mlPerHour: roundTo((volumeMl / timeMin) * 60, 2),
    mlPerMin: roundTo(volumeMl / timeMin, 3),
  };
}

/** Tiempo de infusión (min) = (Volumen x Factor) / Gotas por minuto. */
export function infusionTimeMinutes(volumeMl: number, factor: number, dropsPerMin: number): number {
  requirePositive(volumeMl, 'Volumen');
  requirePositive(factor, 'Factor de goteo');
  requirePositive(dropsPerMin, 'Gotas por minuto');
  return roundTo((volumeMl * factor) / dropsPerMin, 1);
}

export type DoseInput = {
  dosePerKg: number;
  weightKg: number;
  concentrationMgMl: number;
  maxPerKgDay?: number | null;
  dosesPerDay?: number | null;
};

export type DoseOutput = {
  totalMg: number;
  volumeMl: number;
  dailyMg: number | null;
  dailyLimitMg: number | null;
  exceedsDailyLimit: boolean;
};

/**
 * Dosis total = dosis indicada (mg/kg/dosis) x peso (kg).
 * Volumen a administrar = dosis total / concentración (mg/mL).
 */
export function prescribedDose({ dosePerKg, weightKg, concentrationMgMl, maxPerKgDay, dosesPerDay }: DoseInput): DoseOutput {
  requirePositive(dosePerKg, 'Dosis indicada');
  requirePositive(weightKg, 'Peso');
  requirePositive(concentrationMgMl, 'Concentración');
  if (maxPerKgDay != null && maxPerKgDay > 0) requirePositive(maxPerKgDay, 'Dosis máxima diaria');
  const totalMg = roundTo(dosePerKg * weightKg, 3);
  const volumeMl = roundTo(totalMg / concentrationMgMl, 3);
  const dailyMg = dosesPerDay && dosesPerDay > 0 ? roundTo(totalMg * dosesPerDay, 3) : null;
  const dailyLimitMg = maxPerKgDay && maxPerKgDay > 0 ? roundTo(maxPerKgDay * weightKg, 3) : null;
  return {
    totalMg,
    volumeMl,
    dailyMg,
    dailyLimitMg,
    exceedsDailyLimit: dailyMg != null && dailyLimitMg != null ? dailyMg > dailyLimitMg : false,
  };
}

export type DilutionOutput = { stockVolumeMl: number; solventVolumeMl: number; ratio: string };

/** C1 x V1 = C2 x V2, despejando V1 (volumen de la solución concentrada). */
export function dilution(stockConcentration: number, targetConcentration: number, finalVolumeMl: number): DilutionOutput {
  requirePositive(stockConcentration, 'Concentración inicial');
  requirePositive(targetConcentration, 'Concentración deseada');
  requirePositive(finalVolumeMl, 'Volumen final');
  if (targetConcentration >= stockConcentration) {
    throw new ValidationError('La concentración deseada debe ser menor que la inicial: una dilución no concentra.', 'target');
  }
  const stockVolumeMl = roundTo((targetConcentration * finalVolumeMl) / stockConcentration, 3);
  if (stockVolumeMl > finalVolumeMl) {
    throw new ValidationError('El volumen calculado excede el volumen final; revisa las concentraciones.', 'stock');
  }
  const solventVolumeMl = roundTo(finalVolumeMl - stockVolumeMl, 3);
  const ratioValue = roundTo(finalVolumeMl / stockVolumeMl, 1);
  return { stockVolumeMl, solventVolumeMl, ratio: `1:${ratioValue}` };
}

export type BmiBand = {
  label: string;
  tone: 'neutral' | 'success' | 'warning' | 'danger';
};

/** Clasificación de IMC para adultos (OMS). */
export function bmiBand(bmi: number): BmiBand {
  if (bmi < 18.5) return { label: 'Bajo peso', tone: 'warning' };
  if (bmi < 25) return { label: 'Peso normal', tone: 'success' };
  if (bmi < 30) return { label: 'Sobrepeso', tone: 'warning' };
  if (bmi < 35) return { label: 'Obesidad grado I', tone: 'danger' };
  if (bmi < 40) return { label: 'Obesidad grado II', tone: 'danger' };
  return { label: 'Obesidad grado III', tone: 'danger' };
}

export function bmi(weightKg: number, heightM: number): { value: number; band: BmiBand } {
  requireRange(weightKg, 1, 400, 'Peso');
  requireRange(heightM, 0.4, 2.5, 'Talla');
  const value = roundTo(weightKg / (heightM * heightM), 2);
  return { value, band: bmiBand(value) };
}

export type FluidBalance = { balanceMl: number; mlPerKgHour: number | null; label: string };

/** Balance = ingresos - egresos. */
export function fluidBalance(intakeMl: number, outputMl: number, weightKg?: number | null, hours?: number | null): FluidBalance {
  if (!Number.isFinite(intakeMl) || intakeMl < 0) throw new ValidationError('Los ingresos no pueden ser negativos.', 'intake');
  if (!Number.isFinite(outputMl) || outputMl < 0) throw new ValidationError('Los egresos no pueden ser negativos.', 'output');
  const balanceMl = roundTo(intakeMl - outputMl, 1);
  let mlPerKgHour: number | null = null;
  if (weightKg && weightKg > 0 && hours && hours > 0) {
    mlPerKgHour = roundTo(outputMl / weightKg / hours, 2);
  }
  const label = balanceMl > 0 ? 'Balance positivo' : balanceMl < 0 ? 'Balance negativo' : 'Balance neutro';
  return { balanceMl, mlPerKgHour, label };
}

export type GlasgowInput = { eye: number; verbal: number; motor: number; intubated?: boolean };
export type GlasgowOutput = { total: number; label: string; tone: 'success' | 'warning' | 'danger'; note: string };

export function glasgow({ eye, verbal, motor, intubated }: GlasgowInput): GlasgowOutput {
  requireRange(eye, 1, 4, 'Apertura ocular');
  requireRange(verbal, 1, 5, 'Respuesta verbal');
  requireRange(motor, 1, 6, 'Respuesta motora');
  const total = eye + verbal + motor;
  let label = 'Leve';
  let tone: GlasgowOutput['tone'] = 'success';
  if (total <= 8) {
    label = 'Grave';
    tone = 'danger';
  } else if (total <= 12) {
    label = 'Moderado';
    tone = 'warning';
  }
  const note =
    total <= 8
      ? 'Glasgow de 8 o menos: se recomienda valorar de inmediato la vía aérea y la protección de la columna.'
      : intubated
        ? 'Registra la respuesta verbal como "1T" (intubado) y anota la causa; el puntaje sigue siendo comparable.'
        : 'Registra cada componente por separado y la hora de la valoración.';
  return { total, label, tone, note };
}

export type BradenInput = {
  sensory: number;
  moisture: number;
  activity: number;
  mobility: number;
  nutrition: number;
  friction: number;
};

export function braden(input: BradenInput): { total: number; label: string; tone: 'success' | 'warning' | 'danger'; recommendation: string } {
  const keys: Array<[keyof BradenInput, string]> = [
    ['sensory', 'Percepción sensorial'],
    ['moisture', 'Humedad'],
    ['activity', 'Actividad'],
    ['mobility', 'Movilidad'],
    ['nutrition', 'Nutrición'],
    ['friction', 'Fricción y deslizamiento'],
  ];
  for (const [key, name] of keys) requireRange(input[key], 1, 4, name);
  const total = keys.reduce((sum, [key]) => sum + input[key], 0);
  if (total <= 9) {
    return {
      total,
      label: 'Riesgo muy alto',
      tone: 'danger',
      recommendation: 'Aplica medidas preventivas intensivas y revisa la piel en cada turno.',
    };
  }
  if (total <= 12) {
    return {
      total,
      label: 'Riesgo alto',
      tone: 'danger',
      recommendation: 'Cambios de posición frecuentes, superficie de alivio de presión y valoración diaria.',
    };
  }
  if (total <= 14) {
    return {
      total,
      label: 'Riesgo moderado',
      tone: 'warning',
      recommendation: 'Refuerza cambios de posición, hidratación y cuidado de la piel.',
    };
  }
  if (total <= 18) {
    return {
      total,
      label: 'Riesgo leve',
      tone: 'warning',
      recommendation: 'Mantén cuidados básicos y reevalúa si cambia la condición del paciente.',
    };
  }
  return {
    total,
    label: 'Sin riesgo según la escala',
    tone: 'success',
    recommendation: 'Continúa la valoración periódica de la piel.',
  };
}

export type ApgarInput = { appearance: number; pulse: number; grimace: number; activity: number; respiration: number };

export function apgar(input: ApgarInput): { total: number; label: string; tone: 'success' | 'warning' | 'danger' } {
  const keys: Array<[keyof ApgarInput, string]> = [
    ['appearance', 'Color'],
    ['pulse', 'Frecuencia cardiaca'],
    ['grimace', 'Reflejos'],
    ['activity', 'Tono muscular'],
    ['respiration', 'Respiración'],
  ];
  for (const [key, name] of keys) requireRange(input[key], 0, 2, name);
  const total = keys.reduce((sum, [key]) => sum + input[key], 0);
  if (total <= 3) return { total, label: 'Depresión severa', tone: 'danger' };
  if (total <= 6) return { total, label: 'Depresión moderada', tone: 'warning' };
  return { total, label: 'Sin depresión al nacer', tone: 'success' };
}

export type TempUnit = 'C' | 'F' | 'K';

export function convertTemperature(value: number, from: TempUnit, to: TempUnit): number {
  if (!Number.isFinite(value)) throw new ValidationError('La temperatura no es válida.', 'value');
  let celsius: number;
  if (from === 'C') celsius = value;
  else if (from === 'F') celsius = ((value - 32) * 5) / 9;
  else celsius = value - 273.15;
  if (celsius < -273.15) throw new ValidationError('La temperatura no puede estar por debajo del cero absoluto.', 'value');
  let result: number;
  if (to === 'C') result = celsius;
  else if (to === 'F') result = (celsius * 9) / 5 + 32;
  else result = celsius + 273.15;
  return roundTo(result, 2);
}

export type UnitDimension = 'mass' | 'volume';

const massFactors: Record<string, number> = { mcg: 0.000001, mg: 0.001, g: 1, kg: 1000 };
const volumeFactors: Record<string, number> = { mL: 0.001, L: 1 };

export function convertUnit(value: number, from: string, to: string, dimension: UnitDimension): number {
  const table = dimension === 'mass' ? massFactors : volumeFactors;
  const fromFactor = table[from];
  const toFactor = table[to];
  if (fromFactor === undefined || toFactor === undefined) {
    throw new ValidationError('Las unidades no son compatibles entre sí.', 'unit');
  }
  if (!Number.isFinite(value) || value < 0) throw new ValidationError('El valor debe ser un número mayor o igual a cero.', 'value');
  return roundTo((value * fromFactor) / toFactor, 6);
}

export type IvtAdjustment = { dropsPerMin: number; note: string };

/** Ajuste práctico: si el resultado no es entero, orienta al entero más cercano. */
export function practicalDrops(dropsPerMin: number): IvtAdjustment {
  requirePositive(dropsPerMin, 'Gotas por minuto');
  const rounded = Math.round(dropsPerMin);
  const diff = roundTo(Math.abs(rounded - dropsPerMin), 2);
  const note =
    diff === 0
      ? 'La velocidad calculada coincide con gotas enteras.'
      : `Ajusta a ${rounded} gotas/min; la diferencia es de ${diff} gotas/min. Si el equipo lo permite, usa bomba de infusión.`;
  return { dropsPerMin: rounded, note };
}
