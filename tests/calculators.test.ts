import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  apgar,
  bmi,
  bmiBand,
  braden,
  convertTemperature,
  convertUnit,
  dilution,
  dripRate,
  fluidBalance,
  glasgow,
  infusionTimeMinutes,
  prescribedDose,
} from '../modules/calculators/clinical';
import { getCalculator, calculators } from '../modules/calculators/definitions';
import { ValidationError } from '../utils/validation';

describe('Goteo (macrogotero / microgotero)', () => {
  test('macrogotero 500 mL en 8 h a 20 gotas/mL = 20.83 gotas/min', () => {
    const r = dripRate({ volumeMl: 500, timeMin: 480, factor: 20 });
    assert.equal(r.dropsPerMin, 20.83);
    assert.equal(r.dropsPerMinRounded, 21);
    assert.equal(r.mlPerHour, 62.5);
  });

  test('macrogotero 250 mL en 60 min = 83.33 gotas/min y 250 mL/h', () => {
    const r = dripRate({ volumeMl: 250, timeMin: 60, factor: 20 });
    assert.equal(r.dropsPerMin, 83.33);
    assert.equal(r.mlPerHour, 250);
  });

  test('microgotero 1000 mL en 24 h = 41.67 microgotas/min', () => {
    const r = dripRate({ volumeMl: 1000, timeMin: 1440, factor: 60 });
    assert.equal(r.dropsPerMin, 41.67);
  });

  test('microgotero: microgotas/min equivale a mL/h', () => {
    const r = dripRate({ volumeMl: 500, timeMin: 1440, factor: 60 });
    assert.equal(r.dropsPerMin, r.mlPerHour);
  });

  test('rechaza tiempo cero (sin división por cero)', () => {
    assert.throws(() => dripRate({ volumeMl: 500, timeMin: 0, factor: 20 }), ValidationError);
  });

  test('rechaza volumen negativo', () => {
    assert.throws(() => dripRate({ volumeMl: -100, timeMin: 60, factor: 20 }), ValidationError);
  });

  test('rechaza factor cero', () => {
    assert.throws(() => dripRate({ volumeMl: 100, timeMin: 60, factor: 0 }), ValidationError);
  });
});

describe('Tiempo de infusión', () => {
  test('500 mL, factor 20, 21 gotas/min ≈ 476.2 min (7 h 56 min)', () => {
    assert.equal(infusionTimeMinutes(500, 20, 21), 476.2);
  });

  test('250 mL, microgotero 60, 25 microgotas/min = 600 min', () => {
    assert.equal(infusionTimeMinutes(250, 60, 25), 600);
  });

  test('rechaza gotas por minuto cero', () => {
    assert.throws(() => infusionTimeMinutes(250, 20, 0), ValidationError);
  });
});

describe('Dosis prescrita', () => {
  test('15 mg/kg/dosis x 12 kg, 50 mg/mL = 180 mg y 3.6 mL', () => {
    const r = prescribedDose({ dosePerKg: 15, weightKg: 12, concentrationMgMl: 50 });
    assert.equal(r.totalMg, 180);
    assert.equal(r.volumeMl, 3.6);
  });

  test('25 mg/kg/dosis x 10 kg, 100 mg/mL = 250 mg y 2.5 mL', () => {
    const r = prescribedDose({ dosePerKg: 25, weightKg: 10, concentrationMgMl: 100 });
    assert.equal(r.totalMg, 250);
    assert.equal(r.volumeMl, 2.5);
  });

  test('detecta exceso de dosis máxima diaria (3 tomas)', () => {
    const r = prescribedDose({ dosePerKg: 25, weightKg: 10, concentrationMgMl: 100, maxPerKgDay: 50, dosesPerDay: 3 });
    assert.equal(r.dailyMg, 750);
    assert.equal(r.dailyLimitMg, 500);
    assert.equal(r.exceedsDailyLimit, true);
  });

  test('no marca exceso cuando está en el límite', () => {
    const r = prescribedDose({ dosePerKg: 15, weightKg: 12, concentrationMgMl: 50, maxPerKgDay: 60, dosesPerDay: 4 });
    assert.equal(r.dailyMg, 720);
    assert.equal(r.dailyLimitMg, 720);
    assert.equal(r.exceedsDailyLimit, false);
  });

  test('rechaza concentración cero', () => {
    assert.throws(() => prescribedDose({ dosePerKg: 15, weightKg: 12, concentrationMgMl: 0 }), ValidationError);
  });
});

describe('Diluciones', () => {
  test('100 mg/mL a 5 mg/mL en 10 mL: 0.5 mL de concentrado + 9.5 mL solvente', () => {
    const r = dilution(100, 5, 10);
    assert.equal(r.stockVolumeMl, 0.5);
    assert.equal(r.solventVolumeMl, 9.5);
    assert.equal(r.ratio, '1:20');
  });

  test('20 mg/mL a 2 mg/mL en 50 mL: 5 mL + 45 mL', () => {
    const r = dilution(20, 2, 50);
    assert.equal(r.stockVolumeMl, 5);
    assert.equal(r.solventVolumeMl, 45);
  });

  test('rechaza concentración objetivo mayor o igual a la inicial', () => {
    assert.throws(() => dilution(50, 50, 10), ValidationError);
    assert.throws(() => dilution(50, 100, 10), ValidationError);
  });

  test('rechaza volumen final cero', () => {
    assert.throws(() => dilution(100, 5, 0), ValidationError);
  });
});

describe('IMC', () => {
  test('70 kg y 1.75 m = 22.86 (peso normal)', () => {
    const r = bmi(70, 1.75);
    assert.equal(r.value, 22.86);
    assert.equal(r.band.label, 'Peso normal');
  });

  test('100 kg y 1.60 m = 39.06 (obesidad grado II)', () => {
    const r = bmi(100, 1.6);
    assert.equal(r.value, 39.06);
    assert.equal(r.band.label, 'Obesidad grado II');
  });

  test('45 kg y 1.70 m = 15.57 (bajo peso)', () => {
    const r = bmi(45, 1.7);
    assert.equal(r.value, 15.57);
    assert.equal(r.band.label, 'Bajo peso');
  });

  test('clasificación OMS en límites', () => {
    assert.equal(bmiBand(18.49).label, 'Bajo peso');
    assert.equal(bmiBand(18.5).label, 'Peso normal');
    assert.equal(bmiBand(24.99).label, 'Peso normal');
    assert.equal(bmiBand(25).label, 'Sobrepeso');
    assert.equal(bmiBand(30).label, 'Obesidad grado I');
    assert.equal(bmiBand(35).label, 'Obesidad grado II');
    assert.equal(bmiBand(40).label, 'Obesidad grado III');
  });

  test('rechaza talla cero', () => {
    assert.throws(() => bmi(70, 0), ValidationError);
  });
});

describe('Balance hídrico', () => {
  test('2500 mL ingresos - 2100 mL egresos = +400 mL (positivo)', () => {
    const r = fluidBalance(2500, 2100);
    assert.equal(r.balanceMl, 400);
    assert.equal(r.label, 'Balance positivo');
  });

  test('1800 mL ingresos - 2300 mL egresos = -500 mL (negativo)', () => {
    const r = fluidBalance(1800, 2300);
    assert.equal(r.balanceMl, -500);
    assert.equal(r.label, 'Balance negativo');
  });

  test('egresos 2000 mL / 80 kg / 24 h = 1.04 mL/kg/h', () => {
    const r = fluidBalance(3000, 2000, 80, 24);
    assert.equal(r.mlPerKgHour, 1.04);
  });

  test('balance neutro', () => {
    assert.equal(fluidBalance(1500, 1500).label, 'Balance neutro');
  });

  test('rechaza ingresos negativos', () => {
    assert.throws(() => fluidBalance(-10, 0), ValidationError);
  });
});

describe('Escala de Glasgow', () => {
  test('4 + 5 + 6 = 15 leve', () => {
    const r = glasgow({ eye: 4, verbal: 5, motor: 6 });
    assert.equal(r.total, 15);
    assert.equal(r.label, 'Leve');
  });

  test('3 + 4 + 5 = 12 moderado', () => {
    const r = glasgow({ eye: 3, verbal: 4, motor: 5 });
    assert.equal(r.total, 12);
    assert.equal(r.label, 'Moderado');
  });

  test('1 + 1 + 1 = 3 grave', () => {
    const r = glasgow({ eye: 1, verbal: 1, motor: 1 });
    assert.equal(r.total, 3);
    assert.equal(r.label, 'Grave');
  });

  test('2 + 2 + 4 = 8 grave (valorar vía aérea)', () => {
    const r = glasgow({ eye: 2, verbal: 3, motor: 4 });
    assert.equal(r.total, 9);
    assert.equal(r.label, 'Moderado');
    const r2 = glasgow({ eye: 2, verbal: 2, motor: 4 });
    assert.equal(r2.total, 8);
    assert.equal(r2.label, 'Grave');
  });

  test('rechaza valores fuera de rango', () => {
    assert.throws(() => glasgow({ eye: 5, verbal: 5, motor: 6 }), ValidationError);
    assert.throws(() => glasgow({ eye: 4, verbal: 0, motor: 6 }), ValidationError);
  });
});

describe('Escala de Braden', () => {
  test('puntaje máximo 24 → sin riesgo', () => {
    const r = braden({ sensory: 4, moisture: 4, activity: 4, mobility: 4, nutrition: 4, friction: 4 });
    assert.equal(r.total, 24);
    assert.equal(r.label, 'Sin riesgo según la escala');
  });

  test('puntaje 23 (máximo real 4+4+4+4+4+3) → sin riesgo', () => {
    const r = braden({ sensory: 4, moisture: 4, activity: 4, mobility: 4, nutrition: 4, friction: 3 });
    assert.equal(r.total, 23);
  });

  test('puntaje 6 → riesgo muy alto', () => {
    const r = braden({ sensory: 1, moisture: 1, activity: 1, mobility: 1, nutrition: 1, friction: 1 });
    assert.equal(r.total, 6);
    assert.equal(r.label, 'Riesgo muy alto');
  });

  test('puntaje 14 → riesgo moderado', () => {
    const r = braden({ sensory: 3, moisture: 3, activity: 2, mobility: 2, nutrition: 2, friction: 2 });
    assert.equal(r.total, 14);
    assert.equal(r.label, 'Riesgo moderado');
  });

  test('puntaje 10 → riesgo alto; 16 → riesgo leve', () => {
    assert.equal(braden({ sensory: 2, moisture: 2, activity: 1, mobility: 2, nutrition: 2, friction: 1 }).label, 'Riesgo alto');
    assert.equal(braden({ sensory: 4, moisture: 3, activity: 2, mobility: 3, nutrition: 2, friction: 2 }).label, 'Riesgo leve');
  });

  test('rechaza valores fuera de rango', () => {
    assert.throws(() => braden({ sensory: 5, moisture: 4, activity: 4, mobility: 4, nutrition: 4, friction: 3 }), ValidationError);
  });
});

describe('APGAR', () => {
  test('10 puntos → sin depresión', () => {
    const r = apgar({ appearance: 2, pulse: 2, grimace: 2, activity: 2, respiration: 2 });
    assert.equal(r.total, 10);
    assert.equal(r.label, 'Sin depresión al nacer');
  });

  test('5 puntos → depresión moderada', () => {
    const r = apgar({ appearance: 1, pulse: 1, grimace: 1, activity: 1, respiration: 1 });
    assert.equal(r.total, 5);
    assert.equal(r.label, 'Depresión moderada');
  });

  test('2 puntos → depresión severa', () => {
    const r = apgar({ appearance: 0, pulse: 1, grimace: 0, activity: 0, respiration: 1 });
    assert.equal(r.total, 2);
    assert.equal(r.label, 'Depresión severa');
  });

  test('límite 3 / 4 / 6 / 7', () => {
    assert.equal(apgar({ appearance: 0, pulse: 1, grimace: 1, activity: 1, respiration: 0 }).label, 'Depresión severa');
    assert.equal(apgar({ appearance: 1, pulse: 1, grimace: 1, activity: 1, respiration: 0 }).label, 'Depresión moderada');
    assert.equal(apgar({ appearance: 1, pulse: 2, grimace: 1, activity: 1, respiration: 1 }).label, 'Depresión moderada');
    assert.equal(apgar({ appearance: 2, pulse: 2, grimace: 1, activity: 1, respiration: 1 }).label, 'Sin depresión al nacer');
  });

  test('rechaza valores fuera de 0–2', () => {
    assert.throws(() => apgar({ appearance: 3, pulse: 2, grimace: 2, activity: 2, respiration: 2 }), ValidationError);
  });
});

describe('Temperatura y conversión de unidades', () => {
  test('37 °C = 98.6 °F = 310.15 K', () => {
    assert.equal(convertTemperature(37, 'C', 'F'), 98.6);
    assert.equal(convertTemperature(37, 'C', 'K'), 310.15);
  });

  test('100 °F = 37.78 °C', () => {
    assert.equal(convertTemperature(100, 'F', 'C'), 37.78);
  });

  test('0 °C = 273.15 K', () => {
    assert.equal(convertTemperature(0, 'C', 'K'), 273.15);
  });

  test('rechaza temperatura bajo cero absoluto', () => {
    assert.throws(() => convertTemperature(-300, 'C', 'F'), ValidationError);
  });

  test('masa: 1 g = 1000 mg; 500 mcg = 0.5 mg; 2 kg = 2000 g', () => {
    assert.equal(convertUnit(1, 'g', 'mg', 'mass'), 1000);
    assert.equal(convertUnit(500, 'mcg', 'mg', 'mass'), 0.5);
    assert.equal(convertUnit(2, 'kg', 'g', 'mass'), 2000);
  });

  test('volumen: 2.5 L = 2500 mL; 250 mL = 0.25 L', () => {
    assert.equal(convertUnit(2.5, 'L', 'mL', 'volume'), 2500);
    assert.equal(convertUnit(250, 'mL', 'L', 'volume'), 0.25);
  });

  test('rechaza unidades incompatibles (mL → mg) y negativos', () => {
    assert.throws(() => convertUnit(10, 'mL', 'mg', 'volume'), ValidationError);
    assert.throws(() => convertUnit(-5, 'g', 'mg', 'mass'), ValidationError);
  });
});

describe('Definiciones de calculadora (capa UI)', () => {
  test('13 calculadoras registradas con slug único', () => {
    assert.equal(calculators.length, 13);
    assert.equal(new Set(calculators.map((c) => c.slug)).size, 13);
  });

  test('getCalculator encuentra microgotero', () => {
    const def = getCalculator('microgotero');
    assert.ok(def); const c = def!;
    const out = c.compute({ volume: '500', time: '480' });
    assert.equal(out.primary.value, '62.5');
    assert.equal(out.primary.unit, 'microgotas/min');
  });

  test('normogotero con valores del ejemplo de interfaz: 250 mL / 60 min / 20 = 83.33', () => {
    const def = getCalculator('normogotero');
    assert.ok(def); const c = def!;
    const out = c.compute({ volume: '250', time: '60', factor: '20' });
    assert.equal(out.primary.value, '83.33');
  });

  test('dosis marca advertencia si supera el máximo diario', () => {
    const def = getCalculator('dosis');
    assert.ok(def); const c = def!;
    const out = c.compute({ dosePerKg: '25', weight: '10', concentration: '100', maxDay: '50', dosesPerDay: '3' });
    assert.equal(out.primary.value, '2.5');
    assert.equal(out.tone, 'danger');
    assert.ok(out.warnings.some((w) => w.includes('supera')));
  });

  test('conversión de unidades rechaza mezclar masa y volumen desde la UI', () => {
    const def = getCalculator('conversion-unidades');
    assert.ok(def); const c = def!;
    assert.throws(() => c.compute({ dimension: 'mass', value: '10', from: 'mL', to: 'mg' }), ValidationError);
  });

  test('entrada vacía produce ValidationError legible', () => {
    const def = getCalculator('imc');
    assert.ok(def); const c = def!;
    assert.throws(() => c.compute({ weight: '', height: '1.7' }), /Peso/);
  });
});
