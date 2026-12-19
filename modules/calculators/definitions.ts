import { ValidationError, roundTo } from '../../utils/validation';
import {
  apgar,
  bmi,
  braden,
  convertTemperature,
  convertUnit,
  dilution,
  dripRate,
  fluidBalance,
  glasgow,
  infusionTimeMinutes,
  practicalDrops,
  prescribedDose,
} from './clinical';
import type { CalculatorDef, CalculatorOutput, FieldOption } from './types';

function readNum(inputs: Record<string, string>, key: string, label: string): number {
  const raw = inputs[key];
  if (raw === undefined || raw.trim() === '') throw new ValidationError(`Escribe un valor en "${label}".`, key);
  const normalized = raw.replace(',', '.').trim();
  if (!/^-?\d*\.?\d+$/.test(normalized)) throw new ValidationError(`"${label}" debe ser numérico.`, key);
  const value = Number(normalized);
  if (!Number.isFinite(value)) throw new ValidationError(`"${label}" no es válido.`, key);
  return value;
}

function readOptionalNum(inputs: Record<string, string>, key: string): number | null {
  const raw = inputs[key];
  if (raw === undefined || raw.trim() === '') return null;
  return readNum(inputs, key, key);
}

function readSelect(inputs: Record<string, string>, key: string, label: string, options: FieldOption[]): string {
  const raw = inputs[key];
  if (raw === undefined || raw === '') {
    const first = options[0];
    if (!first) throw new ValidationError(`Selecciona "${label}".`, key);
    return first.value;
  }
  if (!options.some((o) => o.value === raw)) throw new ValidationError(`Selecciona una opción válida en "${label}".`, key);
  return raw;
}

const factorOptions: FieldOption[] = [
  { label: '20 gotas/mL (macrogotero)', value: '20' },
  { label: '15 gotas/mL', value: '15' },
  { label: '10 gotas/mL', value: '10' },
  { label: '60 microgotas/mL', value: '60' },
];

function dripOutput(volumeMl: number, timeMin: number, factor: number, kind: 'gotas' | 'microgotas'): CalculatorOutput {
  const result = dripRate({ volumeMl, timeMin, factor });
  const adjustment = practicalDrops(result.dropsPerMin);
  const unit = kind === 'microgotas' ? 'microgotas/min' : 'gotas/min';
  const warnings: string[] = [];
  if (result.dropsPerMin < 1) warnings.push('Velocidad menor a 1 gota/min: usa bomba de infusión para mayor exactitud.');
  if (result.mlPerHour > 500) warnings.push('Velocidad mayor a 500 mL/h: verifica la indicación y el acceso vascular.');
  return {
    primary: { label: 'Velocidad de infusión', value: String(result.dropsPerMin), unit },
    details: [
      { label: 'Ajuste a gotas enteras', value: String(adjustment.dropsPerMin), unit },
      { label: 'Equivalente', value: String(result.mlPerHour), unit: 'mL/h' },
      { label: 'Factor utilizado', value: String(factor), unit: 'gotas/mL' },
      { label: 'Tiempo', value: String(timeMin), unit: 'min' },
    ],
    warnings: [...warnings, adjustment.note],
    tone: 'neutral',
  };
}

export const calculators: CalculatorDef[] = [
  {
    slug: 'microgotero',
    name: 'Microgotero',
    short: 'Microgotas por minuto con equipo de 60 microgotas/mL.',
    category: 'goteo',
    icon: 'water-outline',
    formula: 'Microgotas/min = (Volumen en mL × 60) / Tiempo en minutos',
    procedure: [
      'Verifica la indicación: volumen total y tiempo de infusión.',
      'Sustituye el volumen y el tiempo en la fórmula.',
      'Multiplica el volumen por 60 y divide entre los minutos.',
      'Ajusta el equipo y documenta la velocidad en la hoja de enfermería.',
    ],
    notes: [
      'El microgotero entrega 60 microgotas por mililitro; el volumen en mL por hora equivale al número de microgotas por minuto.',
      'En neonatos y pacientes críticos se prefiere bomba de infusión volumétrica.',
    ],
    fields: [
      { key: 'volume', label: 'Volumen', unit: 'mL', kind: 'number', placeholder: '500' },
      { key: 'time', label: 'Tiempo', unit: 'min', kind: 'number', placeholder: '480' },
    ],
    compute: (inputs) => {
      const volume = readNum(inputs, 'volume', 'Volumen');
      const time = readNum(inputs, 'time', 'Tiempo');
      return dripOutput(volume, time, 60, 'microgotas');
    },
    references: ['Fundamentos de enfermería: administración de medicamentos por vía intravenosa (Brunner y Suddarth, 14a ed., 2019).'],
  },
  {
    slug: 'normogotero',
    name: 'Normogotero',
    short: 'Gotas por minuto con macrogotero de 20 gotas/mL.',
    category: 'goteo',
    icon: 'speedometer-outline',
    formula: 'Gotas/min = (Volumen en mL × 20) / Tiempo en minutos',
    procedure: [
      'Confirma el factor del equipo (20 gotas/mL es el habitual en México).',
      'Sustituye volumen y tiempo en la fórmula.',
      'Divide el producto entre los minutos de infusión.',
      'Ajusta la pinza de regulación y verifica la velocidad en un minuto completo.',
    ],
    notes: [
      'El factor de goteo está impreso en el empaque del equipo; algunos macrogoteros son de 15 o 10 gotas/mL.',
      'Redondear gotas puede generar diferencias de volumen; en infusiones prolongadas usa bomba.',
    ],
    fields: [
      { key: 'volume', label: 'Volumen', unit: 'mL', kind: 'number', placeholder: '500' },
      { key: 'time', label: 'Tiempo', unit: 'min', kind: 'number', placeholder: '480' },
      { key: 'factor', label: 'Factor de goteo', unit: 'gotas/mL', kind: 'select', options: factorOptions, defaultValue: '20' },
    ],
    compute: (inputs) => {
      const volume = readNum(inputs, 'volume', 'Volumen');
      const time = readNum(inputs, 'time', 'Tiempo');
      const factor = Number(readSelect(inputs, 'factor', 'Factor de goteo', factorOptions));
      return dripOutput(volume, time, factor, 'gotas');
    },
    references: ['NOM-022-SSA3-2012, que regula la administración de terapia de infusión (SSA, México).'],
  },
  {
    slug: 'gotas-por-minuto',
    name: 'Gotas por minuto',
    short: 'Calcula gotas/min con cualquier factor de equipo.',
    category: 'goteo',
    icon: 'timer-outline',
    formula: 'Gotas/min = (Volumen × Factor) / Tiempo',
    procedure: [
      'Identifica el factor del equipo en gotas por mL.',
      'Introduce volumen y tiempo.',
      'Aplica la fórmula y ajusta a gotas enteras.',
      'Cuenta las gotas durante un minuto para comprobar la regulación.',
    ],
    notes: ['Este cálculo es una estimación: la viscosidad, la altura y la vía influyen en el gasto real.'],
    fields: [
      { key: 'volume', label: 'Volumen', unit: 'mL', kind: 'number', placeholder: '250' },
      { key: 'time', label: 'Tiempo', unit: 'min', kind: 'number', placeholder: '60' },
      { key: 'factor', label: 'Factor de goteo', unit: 'gotas/mL', kind: 'select', options: factorOptions, defaultValue: '20' },
    ],
    compute: (inputs) => {
      const volume = readNum(inputs, 'volume', 'Volumen');
      const time = readNum(inputs, 'time', 'Tiempo');
      const factor = Number(readSelect(inputs, 'factor', 'Factor de goteo', factorOptions));
      return dripOutput(volume, time, factor, factor === 60 ? 'microgotas' : 'gotas');
    },
    references: ['Guía de práctica clínica: terapia intravenosa y cuidados de enfermería (IMSS, 2019).'],
  },
  {
    slug: 'tiempo-infusion',
    name: 'Tiempo de infusión',
    short: 'Duración estimada de una infusión según gotas/min.',
    category: 'goteo',
    icon: 'hourglass-outline',
    formula: 'Tiempo (min) = (Volumen × Factor) / Gotas por minuto',
    procedure: [
      'Confirma el volumen y el factor del equipo.',
      'Registra las gotas por minuto indicadas.',
      'Calcula los minutos y conviértelos a horas y minutos.',
    ],
    notes: ['Verifica el tiempo máximo permitido para cada medicamento; algunos requieren bomba.'],
    fields: [
      { key: 'volume', label: 'Volumen', unit: 'mL', kind: 'number', placeholder: '500' },
      { key: 'factor', label: 'Factor de goteo', unit: 'gotas/mL', kind: 'select', options: factorOptions, defaultValue: '20' },
      { key: 'drops', label: 'Gotas por minuto', unit: 'gotas/min', kind: 'number', placeholder: '21' },
    ],
    compute: (inputs) => {
      const volume = readNum(inputs, 'volume', 'Volumen');
      const factor = Number(readSelect(inputs, 'factor', 'Factor de goteo', factorOptions));
      const drops = readNum(inputs, 'drops', 'Gotas por minuto');
      const minutes = infusionTimeMinutes(volume, factor, drops);
      const hours = Math.floor(minutes / 60);
      const rest = Math.round(minutes % 60);
      return {
        primary: { label: 'Tiempo de infusión', value: hours > 0 ? `${hours} h ${String(rest).padStart(2, '0')} min` : `${rest} min` },
        details: [
          { label: 'Total en minutos', value: String(minutes), unit: 'min' },
          { label: 'Total en horas', value: String(roundTo(minutes / 60, 2)), unit: 'h' },
          { label: 'Volumen', value: String(volume), unit: 'mL' },
        ],
        warnings: minutes > 1440 ? ['Más de 24 horas de infusión: revisa la indicación, la estabilidad del fármaco y el sitio.'] : [],
        tone: 'neutral',
      };
    },
    references: ['Brunner y Suddarth. Enfermería médico-quirúrgica, 14a ed., 2019.'],
  },
  {
    slug: 'dosis',
    name: 'Dosis prescrita',
    short: 'Dosis por kg y volumen a administrar según concentración.',
    category: 'dosis',
    icon: 'flask-outline',
    formula: 'Dosis total (mg) = mg/kg/dosis × peso (kg); Volumen (mL) = dosis total / concentración (mg/mL)',
    procedure: [
      'Copia la dosis indicada en la prescripción y el peso actual.',
      'Verifica la concentración real de la presentación disponible.',
      'Calcula la dosis total y el volumen a administrar.',
      'Si indicaste dosis máxima diaria, compara el total del día con el límite.',
      'Confirma con un segundo profesional antes de administrar.',
    ],
    notes: [
      'Este resultado es una verificación educativa; no sustituye la prescripción ni el protocolo institucional.',
      'En pediatría pesa al paciente en la misma báscula y registra la hora.',
      'Volúmenes menores a 0.1 mL requieren jeringa de insulina o dilución.',
    ],
    fields: [
      { key: 'dosePerKg', label: 'Dosis indicada', unit: 'mg/kg/dosis', kind: 'number', placeholder: '15' },
      { key: 'weight', label: 'Peso', unit: 'kg', kind: 'number', placeholder: '12' },
      { key: 'concentration', label: 'Concentración', unit: 'mg/mL', kind: 'number', placeholder: '50' },
      { key: 'maxDay', label: 'Dosis máxima (opcional)', unit: 'mg/kg/día', kind: 'number', placeholder: '60' },
      { key: 'dosesPerDay', label: 'Tomas al día (opcional)', kind: 'number', placeholder: '3' },
    ],
    compute: (inputs) => {
      const dosePerKg = readNum(inputs, 'dosePerKg', 'Dosis indicada');
      const weight = readNum(inputs, 'weight', 'Peso');
      const concentration = readNum(inputs, 'concentration', 'Concentración');
      const maxDay = readOptionalNum(inputs, 'maxDay');
      const dosesPerDay = readOptionalNum(inputs, 'dosesPerDay');
      const result = prescribedDose({
        dosePerKg,
        weightKg: weight,
        concentrationMgMl: concentration,
        maxPerKgDay: maxDay,
        dosesPerDay,
      });
      const warnings: string[] = [];
      if (result.exceedsDailyLimit) {
        warnings.push(`La dosis diaria (${result.dailyMg} mg) supera el límite de ${result.dailyLimitMg} mg. No administres sin revisar la prescripción.`);
      }
      if (result.volumeMl > 0 && result.volumeMl < 0.1) warnings.push('Volumen menor a 0.1 mL: usa jeringa de insulina o diluye según el protocolo.');
      if (result.volumeMl > 50) warnings.push('Volumen mayor a 50 mL por dosis: verifica la vía y el tiempo de administración.');
      return {
        primary: { label: 'Volumen a administrar', value: String(result.volumeMl), unit: 'mL' },
        details: [
          { label: 'Dosis total', value: String(result.totalMg), unit: 'mg' },
          { label: 'Concentración', value: String(concentration), unit: 'mg/mL' },
          ...(result.dailyMg != null ? [{ label: 'Total del día', value: String(result.dailyMg), unit: 'mg' }] : []),
          ...(result.dailyLimitMg != null ? [{ label: 'Límite diario', value: String(result.dailyLimitMg), unit: 'mg' }] : []),
        ],
        warnings: warnings.length ? warnings : ['Verifica siempre la prescripción completa: dosis, vía, frecuencia y duración.'],
        tone: result.exceedsDailyLimit ? 'danger' : 'neutral',
      };
    },
    references: [
      'Goodman & Gilman. Las bases farmacológicas de la terapéutica, 14a ed., 2023.',
      'Secretaría de Salud. Guía para la administración segura de medicamentos, 2019.',
    ],
  },
  {
    slug: 'diluciones',
    name: 'Diluciones',
    short: 'Volumen de concentrado y solvente para una concentración objetivo.',
    category: 'dosis',
    icon: 'beaker-outline',
    formula: 'C1 × V1 = C2 × V2; Solvente = V2 − V1',
    procedure: [
      'Confirma la concentración inicial y la concentración deseada.',
      'Define el volumen final que vas a preparar.',
      'Despeja el volumen de concentrado: V1 = (C2 × V2) / C1.',
      'Resta para obtener el volumen de solvente.',
      'Verifica la compatibilidad y la estabilidad del medicamento.',
    ],
    notes: [
      'Usa siempre la misma unidad de concentración en los tres datos.',
      'No todas las soluciones son compatibles: consulta la ficha del medicamento y el protocolo.',
    ],
    fields: [
      { key: 'stock', label: 'Concentración inicial', unit: 'mg/mL', kind: 'number', placeholder: '100' },
      { key: 'target', label: 'Concentración deseada', unit: 'mg/mL', kind: 'number', placeholder: '5' },
      { key: 'finalVolume', label: 'Volumen final', unit: 'mL', kind: 'number', placeholder: '10' },
    ],
    compute: (inputs) => {
      const stock = readNum(inputs, 'stock', 'Concentración inicial');
      const target = readNum(inputs, 'target', 'Concentración deseada');
      const finalVolume = readNum(inputs, 'finalVolume', 'Volumen final');
      const result = dilution(stock, target, finalVolume);
      return {
        primary: { label: 'Volumen de concentrado', value: String(result.stockVolumeMl), unit: 'mL' },
        details: [
          { label: 'Volumen de solvente', value: String(result.solventVolumeMl), unit: 'mL' },
          { label: 'Proporción', value: result.ratio },
          { label: 'Volumen final', value: String(finalVolume), unit: 'mL' },
        ],
        warnings: ['Etiqueta la mezcla con concentración, hora y responsables; verifica compatibilidad antes de administrar.'],
        tone: 'neutral',
      };
    },
    references: ['NOM-072-SSA1-2012, etiquetado de medicamentos. Secretaría de Salud, México.'],
  },
  {
    slug: 'imc',
    name: 'Índice de masa corporal',
    short: 'IMC y clasificación para adultos.',
    category: 'antropometria',
    icon: 'body-outline',
    formula: 'IMC = Peso (kg) / Talla (m)²',
    procedure: [
      'Pesa y mide al paciente con técnica estandarizada.',
      'Convierte la talla a metros si la tienes en centímetros.',
      'Divide el peso entre la talla al cuadrado.',
      'Interpreta con la clasificación de la OMS para adultos.',
    ],
    notes: [
      'No aplica igual en menores de 18 años, embarazo, atletas ni personas con gran masa muscular.',
      'En adultos mayores conviene complementar con otras mediciones.',
    ],
    fields: [
      { key: 'weight', label: 'Peso', unit: 'kg', kind: 'number', placeholder: '70' },
      { key: 'height', label: 'Talla', unit: 'm', kind: 'number', placeholder: '1.70', help: 'Si mides en centímetros, divide entre 100.' },
    ],
    compute: (inputs) => {
      const weight = readNum(inputs, 'weight', 'Peso');
      const height = readNum(inputs, 'height', 'Talla');
      const result = bmi(weight, height);
      const warnings: string[] = [];
      if (height > 3) warnings.push('La talla parece estar en centímetros: divídela entre 100.');
      return {
        primary: { label: 'IMC', value: String(result.value), unit: 'kg/m²' },
        details: [
          { label: 'Clasificación OMS', value: result.band.label },
          { label: 'Peso', value: String(weight), unit: 'kg' },
          { label: 'Talla', value: String(height), unit: 'm' },
        ],
        warnings: warnings.length ? warnings : ['Clasificación de la OMS para adultos de 18 a 64 años.'],
        tone: result.band.tone,
      };
    },
    references: ['Organización Mundial de la Salud. Obesidad y sobrepeso, clasificación del IMC para adultos.'],
  },
  {
    slug: 'balance-hidrico',
    name: 'Balance hídrico',
    short: 'Diferencia entre ingresos y egresos en 24 horas.',
    category: 'liquidos',
    icon: 'swap-vertical-outline',
    formula: 'Balance = Ingresos totales − Egresos totales',
    procedure: [
      'Suma todos los ingresos del periodo (oral, intravenoso, medicamentos, irrigaciones).',
      'Suma los egresos (diuresis, drenajes, vómito, pérdidas por sonda, sangrado).',
      'Resta egresos de ingresos.',
      'Si registras peso y horas, calcula los egresos por kg y hora (mL/kg/h).',
    ],
    notes: [
      'Registra cada turno y cierra el balance a la misma hora.',
      'Las pérdidas insensibles no siempre se cuantifican: consigna la estimación institucional.',
    ],
    fields: [
      { key: 'intake', label: 'Ingresos totales', unit: 'mL', kind: 'number', placeholder: '2500' },
      { key: 'output', label: 'Egresos totales', unit: 'mL', kind: 'number', placeholder: '2100' },
      { key: 'weight', label: 'Peso (opcional)', unit: 'kg', kind: 'number', placeholder: '80' },
      { key: 'hours', label: 'Periodo (opcional)', unit: 'h', kind: 'number', placeholder: '24' },
    ],
    compute: (inputs) => {
      const intake = readNum(inputs, 'intake', 'Ingresos totales');
      const output = readNum(inputs, 'output', 'Egresos totales');
      const weight = readOptionalNum(inputs, 'weight');
      const hours = readOptionalNum(inputs, 'hours');
      const result = fluidBalance(intake, output, weight, hours);
      const details = [
        { label: 'Ingresos', value: String(intake), unit: 'mL' },
        { label: 'Egresos', value: String(output), unit: 'mL' },
      ];
      if (result.mlPerKgHour != null) details.push({ label: 'Egresos por kg/h', value: String(result.mlPerKgHour), unit: 'mL/kg/h' });
      return {
        primary: { label: result.label, value: `${result.balanceMl > 0 ? '+' : ''}${result.balanceMl}`, unit: 'mL' },
        details,
        warnings: ['Un balance aislado no define tratamiento: interpreta con la clínica, peso, electrolitos y diuresis.'],
        tone: 'neutral',
      };
    },
    references: ['Brunner y Suddarth. Enfermería médico-quirúrgica, 14a ed., 2019 (equilibrio hidroelectrolítico).'],
  },
  {
    slug: 'glasgow',
    name: 'Escala de Glasgow',
    short: 'Nivel de conciencia: ocular, verbal y motora.',
    category: 'escalas',
    icon: 'pulse-outline',
    formula: 'Total = Ocular (1–4) + Verbal (1–5) + Motora (1–6)',
    procedure: [
      'Valora primero la apertura ocular, luego la respuesta verbal y al final la motora.',
      'Registra cada componente por separado (por ejemplo 3-4-5 = 12).',
      'Suma los tres valores; el mínimo es 3 y el máximo 15.',
      'Anota la hora, la causa de la valoración y si el paciente está sedado o intubado.',
    ],
    notes: [
      'Si el paciente está intubado, registra la respuesta verbal como 1T.',
      'Un Glasgow de 8 o menos obliga a valorar la protección de la vía aérea.',
    ],
    fields: [
      {
        key: 'eye',
        label: 'Apertura ocular',
        kind: 'select',
        defaultValue: '4',
        options: [
          { label: '4 · Espontánea', value: '4' },
          { label: '3 · A la voz', value: '3' },
          { label: '2 · Al dolor', value: '2' },
          { label: '1 · Sin respuesta', value: '1' },
        ],
      },
      {
        key: 'verbal',
        label: 'Respuesta verbal',
        kind: 'select',
        defaultValue: '5',
        options: [
          { label: '5 · Orientada', value: '5' },
          { label: '4 · Confusa', value: '4' },
          { label: '3 · Palabras inapropiadas', value: '3' },
          { label: '2 · Sonidos incomprensibles', value: '2' },
          { label: '1 · Sin respuesta', value: '1' },
        ],
      },
      {
        key: 'motor',
        label: 'Respuesta motora',
        kind: 'select',
        defaultValue: '6',
        options: [
          { label: '6 · Obedece órdenes', value: '6' },
          { label: '5 · Localiza el dolor', value: '5' },
          { label: '4 · Retira al dolor', value: '4' },
          { label: '3 · Flexión anormal', value: '3' },
          { label: '2 · Extensión anormal', value: '2' },
          { label: '1 · Sin respuesta', value: '1' },
        ],
      },
    ],
    compute: (inputs) => {
      const eye = Number(readSelect(inputs, 'eye', 'Apertura ocular', [{ label: '4', value: '4' }, { label: '3', value: '3' }, { label: '2', value: '2' }, { label: '1', value: '1' }]));
      const verbal = Number(readSelect(inputs, 'verbal', 'Respuesta verbal', [
        { label: '5', value: '5' },
        { label: '4', value: '4' },
        { label: '3', value: '3' },
        { label: '2', value: '2' },
        { label: '1', value: '1' },
      ]));
      const motor = Number(readSelect(inputs, 'motor', 'Respuesta motora', [
        { label: '6', value: '6' },
        { label: '5', value: '5' },
        { label: '4', value: '4' },
        { label: '3', value: '3' },
        { label: '2', value: '2' },
        { label: '1', value: '1' },
      ]));
      const result = glasgow({ eye, verbal, motor });
      return {
        primary: { label: 'Glasgow', value: `${result.total}/15`, unit: result.label },
        details: [
          { label: 'Ocular', value: String(eye), unit: '/4' },
          { label: 'Verbal', value: String(verbal), unit: '/5' },
          { label: 'Motora', value: String(motor), unit: '/6' },
        ],
        warnings: [result.note],
        tone: result.tone,
      };
    },
    references: ['Teasdale G, Jennett B. Assessment of coma and impaired consciousness. Lancet. 1974;2(7872):81-84.'],
  },
  {
    slug: 'braden',
    name: 'Escala de Braden',
    short: 'Riesgo de lesiones por presión en seis subescalas.',
    category: 'escalas',
    icon: 'bed-outline',
    formula: 'Total = suma de 6 subescalas (6 a 23 puntos)',
    procedure: [
      'Valora percepción sensorial, humedad, actividad, movilidad, nutrición y fricción.',
      'Asigna de 1 a 4 puntos en cada subescala según la definición.',
      'Suma el total y clasifica el riesgo.',
      'Registra las medidas preventivas implementadas.',
    ],
    notes: [
      'A menor puntaje, mayor riesgo.',
      'La escala no sustituye la valoración integral de la piel.',
    ],
    fields: [
      {
        key: 'sensory',
        label: 'Percepción sensorial',
        kind: 'select',
        defaultValue: '4',
        options: [
          { label: '4 · Sin limitación', value: '4' },
          { label: '3 · Ligeramente limitada', value: '3' },
          { label: '2 · Muy limitada', value: '2' },
          { label: '1 · Completamente limitada', value: '1' },
        ],
      },
      {
        key: 'moisture',
        label: 'Humedad',
        kind: 'select',
        defaultValue: '4',
        options: [
          { label: '4 · Rara vez húmeda', value: '4' },
          { label: '3 · Ocasionalmente húmeda', value: '3' },
          { label: '2 · Muy húmeda', value: '2' },
          { label: '1 · Constantemente húmeda', value: '1' },
        ],
      },
      {
        key: 'activity',
        label: 'Actividad',
        kind: 'select',
        defaultValue: '4',
        options: [
          { label: '4 · Camina con frecuencia', value: '4' },
          { label: '3 · Camina ocasionalmente', value: '3' },
          { label: '2 · En silla', value: '2' },
          { label: '1 · Encamado', value: '1' },
        ],
      },
      {
        key: 'mobility',
        label: 'Movilidad',
        kind: 'select',
        defaultValue: '4',
        options: [
          { label: '4 · Sin limitación', value: '4' },
          { label: '3 · Ligeramente limitada', value: '3' },
          { label: '2 · Muy limitada', value: '2' },
          { label: '1 · Inmóvil', value: '1' },
        ],
      },
      {
        key: 'nutrition',
        label: 'Nutrición',
        kind: 'select',
        defaultValue: '4',
        options: [
          { label: '4 · Excelente', value: '4' },
          { label: '3 · Adecuada', value: '3' },
          { label: '2 · Probablemente inadecuada', value: '2' },
          { label: '1 · Muy pobre', value: '1' },
        ],
      },
      {
        key: 'friction',
        label: 'Fricción y deslizamiento',
        kind: 'select',
        defaultValue: '3',
        options: [
          { label: '3 · Sin problema aparente', value: '3' },
          { label: '2 · Problema potencial', value: '2' },
          { label: '1 · Problema presente', value: '1' },
        ],
      },
    ],
    compute: (inputs) => {
      const pick = (key: string, label: string): number => Number(readSelect(inputs, key, label, [
        { label: '4', value: '4' },
        { label: '3', value: '3' },
        { label: '2', value: '2' },
        { label: '1', value: '1' },
      ]));
      const sensory = pick('sensory', 'Percepción sensorial');
      const moisture = pick('moisture', 'Humedad');
      const activity = pick('activity', 'Actividad');
      const mobility = pick('mobility', 'Movilidad');
      const nutrition = pick('nutrition', 'Nutrición');
      const friction = Number(readSelect(inputs, 'friction', 'Fricción', [
        { label: '3', value: '3' },
        { label: '2', value: '2' },
        { label: '1', value: '1' },
      ]));
      const result = braden({ sensory, moisture, activity, mobility, nutrition, friction });
      return {
        primary: { label: 'Braden', value: `${result.total}/23`, unit: result.label },
        details: [
          { label: 'Percepción', value: String(sensory), unit: '/4' },
          { label: 'Humedad', value: String(moisture), unit: '/4' },
          { label: 'Actividad', value: String(activity), unit: '/4' },
          { label: 'Movilidad', value: String(mobility), unit: '/4' },
          { label: 'Nutrición', value: String(nutrition), unit: '/4' },
          { label: 'Fricción', value: String(friction), unit: '/3' },
        ],
        warnings: [result.recommendation, 'Registra las medidas preventivas y reevalúa según el protocolo.'],
        tone: result.tone,
      };
    },
    references: ['Bergstrom N, Braden BJ, Laguzza A, Holman V. The Braden Scale for predicting pressure sore risk. Nurs Res. 1987;36(4):205-210.'],
  },
  {
    slug: 'apgar',
    name: 'APGAR',
    short: 'Valoración del recién nacido al minuto 1 y 5.',
    category: 'escalas',
    icon: 'heart-outline',
    formula: 'Total = Color + Frecuencia cardiaca + Reflejos + Tono + Respiración (0 a 10)',
    procedure: [
      'Valora los cinco signos al minuto de vida y repite a los 5 minutos.',
      'Asigna 0, 1 o 2 puntos a cada parámetro.',
      'Suma y registra el resultado con la hora.',
      'Si el puntaje es bajo, continúa la reanimación según el protocolo y repite la valoración.',
    ],
    notes: [
      'El APGAR no decide el inicio de la reanimación: guía la respuesta y la evolución.',
      'Registra por separado los puntajes de 1 y 5 minutos.',
    ],
    fields: [
      {
        key: 'appearance',
        label: 'Color',
        kind: 'select',
        defaultValue: '2',
        options: [
          { label: '2 · Rosado', value: '2' },
          { label: '1 · Acrocianosis', value: '1' },
          { label: '0 · Cianótico o pálido', value: '0' },
        ],
      },
      {
        key: 'pulse',
        label: 'Frecuencia cardiaca',
        kind: 'select',
        defaultValue: '2',
        options: [
          { label: '2 · Mayor de 100 lpm', value: '2' },
          { label: '1 · Menor de 100 lpm', value: '1' },
          { label: '0 · Ausente', value: '0' },
        ],
      },
      {
        key: 'grimace',
        label: 'Reflejos',
        kind: 'select',
        defaultValue: '2',
        options: [
          { label: '2 · Llanto o retirada activa', value: '2' },
          { label: '1 · Mueca o retirada débil', value: '1' },
          { label: '0 · Sin respuesta', value: '0' },
        ],
      },
      {
        key: 'activity',
        label: 'Tono muscular',
        kind: 'select',
        defaultValue: '2',
        options: [
          { label: '2 · Movimiento activo', value: '2' },
          { label: '1 · Alguna flexión', value: '1' },
          { label: '0 · Flácido', value: '0' },
        ],
      },
      {
        key: 'respiration',
        label: 'Respiración',
        kind: 'select',
        defaultValue: '2',
        options: [
          { label: '2 · Llanto vigoroso', value: '2' },
          { label: '1 · Lento o irregular', value: '1' },
          { label: '0 · Apnea', value: '0' },
        ],
      },
      {
        key: 'minute',
        label: 'Momento de la valoración',
        kind: 'select',
        defaultValue: '1',
        options: [
          { label: 'Al minuto', value: '1' },
          { label: 'A los 5 minutos', value: '5' },
        ],
      },
    ],
    compute: (inputs) => {
      const pick = (key: string, label: string): number => Number(readSelect(inputs, key, label, [
        { label: '2', value: '2' },
        { label: '1', value: '1' },
        { label: '0', value: '0' },
      ]));
      const appearance = pick('appearance', 'Color');
      const pulse = pick('pulse', 'Frecuencia cardiaca');
      const grimace = pick('grimace', 'Reflejos');
      const activity = pick('activity', 'Tono muscular');
      const respiration = pick('respiration', 'Respiración');
      const minute = readSelect(inputs, 'minute', 'Momento', [{ label: '1', value: '1' }, { label: '5', value: '5' }]);
      const result = apgar({ appearance, pulse, grimace, activity, respiration });
      return {
        primary: { label: `APGAR al minuto ${minute}`, value: `${result.total}/10`, unit: result.label },
        details: [
          { label: 'Color', value: String(appearance), unit: '/2' },
          { label: 'Frecuencia cardiaca', value: String(pulse), unit: '/2' },
          { label: 'Reflejos', value: String(grimace), unit: '/2' },
          { label: 'Tono', value: String(activity), unit: '/2' },
          { label: 'Respiración', value: String(respiration), unit: '/2' },
        ],
        warnings: [
          result.total <= 6
            ? 'Puntaje de 6 o menos: mantén la reanimación y la valoración continua según el protocolo neonatal.'
            : 'Registra también el APGAR de los 5 minutos.',
        ],
        tone: result.tone,
      };
    },
    references: ['Apgar V. A proposal for a new method of evaluation of the newborn infant. Anesth Analg. 1953;32(4):260-267.'],
  },
  {
    slug: 'conversion-unidades',
    name: 'Conversión de unidades',
    short: 'Masa y volumen entre mcg, mg, g, kg, mL y L.',
    category: 'conversion',
    icon: 'git-compare-outline',
    formula: 'Valor destino = Valor × factor de origen / factor de destino',
    procedure: [
      'Elige la magnitud (masa o volumen).',
      'Selecciona las unidades de origen y destino.',
      'Multiplica por el factor de origen y divide entre el de destino.',
      'Comprueba que el resultado tenga sentido clínico.',
    ],
    notes: ['No conviertas entre masa y volumen sin conocer la concentración (densidad o mg/mL).'],
    fields: [
      { key: 'dimension', label: 'Magnitud', kind: 'select', defaultValue: 'mass', options: [
        { label: 'Masa', value: 'mass' },
        { label: 'Volumen', value: 'volume' },
      ] },
      { key: 'value', label: 'Valor', kind: 'number', placeholder: '500' },
      { key: 'from', label: 'Unidad de origen', kind: 'select', defaultValue: 'mg', options: [
        { label: 'microgramos (mcg)', value: 'mcg' },
        { label: 'miligramos (mg)', value: 'mg' },
        { label: 'gramos (g)', value: 'g' },
        { label: 'kilogramos (kg)', value: 'kg' },
        { label: 'mililitros (mL)', value: 'mL' },
        { label: 'litros (L)', value: 'L' },
      ] },
      { key: 'to', label: 'Unidad de destino', kind: 'select', defaultValue: 'g', options: [
        { label: 'microgramos (mcg)', value: 'mcg' },
        { label: 'miligramos (mg)', value: 'mg' },
        { label: 'gramos (g)', value: 'g' },
        { label: 'kilogramos (kg)', value: 'kg' },
        { label: 'mililitros (mL)', value: 'mL' },
        { label: 'litros (L)', value: 'L' },
      ] },
    ],
    compute: (inputs) => {
      const dimension = readSelect(inputs, 'dimension', 'Magnitud', [{ label: 'Masa', value: 'mass' }, { label: 'Volumen', value: 'volume' }]) as 'mass' | 'volume';
      const units = dimension === 'mass' ? ['mcg', 'mg', 'g', 'kg'] : ['mL', 'L'];
      const options = units.map((u) => ({ label: u, value: u }));
      const value = readNum(inputs, 'value', 'Valor');
      const from = readSelect(inputs, 'from', 'Unidad de origen', options);
      const to = readSelect(inputs, 'to', 'Unidad de destino', options);
      const result = convertUnit(value, from, to, dimension);
      return {
        primary: { label: 'Resultado', value: String(result), unit: to },
        details: [
          { label: 'Valor original', value: String(value), unit: from },
          { label: 'Magnitud', value: dimension === 'mass' ? 'Masa' : 'Volumen' },
        ],
        warnings: [],
        tone: 'neutral',
      };
    },
    references: ['Sistema Internacional de Unidades (SI) y tablas de equivalencias farmacológicas.'],
  },
  {
    slug: 'temperatura',
    name: 'Temperatura',
    short: 'Conversión entre Celsius, Fahrenheit y Kelvin.',
    category: 'conversion',
    icon: 'thermometer-outline',
    formula: '°F = (°C × 9/5) + 32; K = °C + 273.15',
    procedure: [
      'Selecciona la unidad de origen y destino.',
      'Introduce la temperatura medida.',
      'Convierte y registra el sitio y el método de medición.',
    ],
    notes: ['La definición de fiebre depende del sitio y del método; sigue el protocolo institucional.'],
    fields: [
      { key: 'value', label: 'Temperatura', kind: 'number', placeholder: '37' },
      { key: 'from', label: 'Unidad', kind: 'select', defaultValue: 'C', options: [
        { label: 'Celsius (°C)', value: 'C' },
        { label: 'Fahrenheit (°F)', value: 'F' },
        { label: 'Kelvin (K)', value: 'K' },
      ] },
      { key: 'to', label: 'Convertir a', kind: 'select', defaultValue: 'F', options: [
        { label: 'Celsius (°C)', value: 'C' },
        { label: 'Fahrenheit (°F)', value: 'F' },
        { label: 'Kelvin (K)', value: 'K' },
      ] },
    ],
    compute: (inputs) => {
      const value = readNum(inputs, 'value', 'Temperatura');
      const from = readSelect(inputs, 'from', 'Unidad', [
        { label: 'C', value: 'C' },
        { label: 'F', value: 'F' },
        { label: 'K', value: 'K' },
      ]) as 'C' | 'F' | 'K';
      const to = readSelect(inputs, 'to', 'Convertir a', [
        { label: 'C', value: 'C' },
        { label: 'F', value: 'F' },
        { label: 'K', value: 'K' },
      ]) as 'C' | 'F' | 'K';
      const result = convertTemperature(value, from, to);
      const celsius = from === 'C' ? value : from === 'F' ? ((value - 32) * 5) / 9 : value - 273.15;
      const warnings: string[] = [];
      if (celsius >= 38) warnings.push('Temperatura de 38 °C o más: correlaciona con la valoración clínica y el protocolo de fiebre.');
      if (celsius <= 35) warnings.push('Temperatura de 35 °C o menos: valora hipotermia y activa el protocolo correspondiente.');
      return {
        primary: { label: 'Resultado', value: String(result), unit: `°${to === 'K' ? 'K' : to}` },
        details: [
          { label: 'Valor original', value: String(value), unit: `°${from === 'K' ? 'K' : from}` },
          { label: 'Equivalente en °C', value: String(roundTo(celsius, 2)), unit: '°C' },
        ],
        warnings,
        tone: warnings.length ? 'warning' : 'neutral',
      };
    },
    references: ['Conversión estándar entre escalas termométricas (SI).'],
  },
];

export function getCalculator(slug: string): CalculatorDef | undefined {
  return calculators.find((c) => c.slug === slug);
}

export function calculatorsByCategory(): Array<{ key: string; title: string; description: string; items: CalculatorDef[] }> {
  const order = ['goteo', 'dosis', 'escalas', 'antropometria', 'conversion', 'liquidos'] as const;
  return order.map((key) => {
    const items = calculators.filter((c) => c.category === key);
    return {
      key,
      title:
        key === 'goteo'
          ? 'Goteo y venoclisis'
          : key === 'dosis'
            ? 'Dosis y diluciones'
            : key === 'escalas'
              ? 'Escalas clínicas'
              : key === 'antropometria'
                ? 'Antropometría'
                : key === 'conversion'
                  ? 'Conversión de unidades'
                  : 'Balance hídrico',
      description: items.length ? items[0]?.short ?? '' : '',
      items,
    };
  });
}
