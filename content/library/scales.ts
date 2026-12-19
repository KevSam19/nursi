import type { SeedScale } from './types';

const REV = '2026-12';

export const scales: SeedScale[] = [
  {
    slug: 'glasgow',
    name: 'Glasgow',
    fullName: 'Escala de coma de Glasgow',
    purpose: 'Cuantificar el nivel de conciencia y detectar deterioro neurológico.',
    description: 'Evalúa tres componentes: apertura ocular (1–4), respuesta verbal (1–5) y respuesta motora (1–6). El puntaje se registra por componentes y como total (3–15).',
    items: [
      {
        key: 'eye',
        label: 'Apertura ocular',
        options: [
          { label: 'Espontánea', points: 4 },
          { label: 'A la voz', points: 3 },
          { label: 'Al dolor', points: 2 },
          { label: 'Sin respuesta', points: 1 },
        ],
      },
      {
        key: 'verbal',
        label: 'Respuesta verbal',
        options: [
          { label: 'Orientada', points: 5 },
          { label: 'Confusa', points: 4 },
          { label: 'Palabras inapropiadas', points: 3 },
          { label: 'Sonidos incomprensibles', points: 2 },
          { label: 'Sin respuesta (o 1T si está intubado)', points: 1 },
        ],
      },
      {
        key: 'motor',
        label: 'Respuesta motora',
        options: [
          { label: 'Obedece órdenes', points: 6 },
          { label: 'Localiza el dolor', points: 5 },
          { label: 'Retira al dolor', points: 4 },
          { label: 'Flexión anormal', points: 3 },
          { label: 'Extensión anormal', points: 2 },
          { label: 'Sin respuesta', points: 1 },
        ],
      },
    ],
    bands: [
      { min: 13, max: 15, label: 'Leve', tone: 'success', recommendation: 'Vigilancia clínica y neurológica periódica según el motivo de ingreso.' },
      { min: 9, max: 12, label: 'Moderado', tone: 'warning', recommendation: 'Vigilancia estrecha, reevaluación frecuente y aviso si desciende 2 puntos o más.' },
      { min: 3, max: 8, label: 'Grave', tone: 'danger', recommendation: 'Valoración inmediata de protección de vía aérea y activación del equipo de respuesta.' },
    ],
    scoringNote: 'Registra cada componente por separado y la hora. Un descenso de 2 puntos o más en la evolución obliga a valorar de inmediato. Si el paciente está intubado, anota la respuesta verbal como 1T.',
    calculatorSlug: 'glasgow',
    referenceIds: ['ref-teasdale', 'ref-brunner'],
    reviewedAt: REV,
  },
  {
    slug: 'braden',
    name: 'Braden',
    fullName: 'Escala de Braden para riesgo de lesiones por presión',
    purpose: 'Estimar el riesgo de desarrollar úlceras por presión y orientar medidas preventivas.',
    description: 'Valora seis subescalas de 1 a 4 puntos (fricción y deslizamiento de 1 a 3). A menor puntaje, mayor riesgo. Total de 6 a 23 puntos.',
    items: [
      {
        key: 'sensory',
        label: 'Percepción sensorial',
        options: [
          { label: '4 · Sin limitaciones', points: 4 },
          { label: '3 · Ligeramente limitada', points: 3 },
          { label: '2 · Muy limitada', points: 2 },
          { label: '1 · Completamente limitada', points: 1 },
        ],
      },
      {
        key: 'moisture',
        label: 'Exposición a la humedad',
        options: [
          { label: '4 · Rara vez húmeda', points: 4 },
          { label: '3 · Ocasionalmente húmeda', points: 3 },
          { label: '2 · Muy húmeda', points: 2 },
          { label: '1 · Constantemente húmeda', points: 1 },
        ],
      },
      {
        key: 'activity',
        label: 'Actividad física',
        options: [
          { label: '4 · Camina con frecuencia', points: 4 },
          { label: '3 · Camina ocasionalmente', points: 3 },
          { label: '2 · En silla', points: 2 },
          { label: '1 · Encamado', points: 1 },
        ],
      },
      {
        key: 'mobility',
        label: 'Movilidad',
        options: [
          { label: '4 · Sin limitaciones', points: 4 },
          { label: '3 · Ligeramente limitada', points: 3 },
          { label: '2 · Muy limitada', points: 2 },
          { label: '1 · Completamente inmóvil', points: 1 },
        ],
      },
      {
        key: 'nutrition',
        label: 'Nutrición',
        options: [
          { label: '4 · Excelente', points: 4 },
          { label: '3 · Adecuada', points: 3 },
          { label: '2 · Probablemente inadecuada', points: 2 },
          { label: '1 · Muy pobre', points: 1 },
        ],
      },
      {
        key: 'friction',
        label: 'Fricción y cizallamiento',
        options: [
          { label: '3 · Sin problema aparente', points: 3 },
          { label: '2 · Problema potencial', points: 2 },
          { label: '1 · Problema presente', points: 1 },
        ],
      },
    ],
    bands: [
      { min: 19, max: 23, label: 'Sin riesgo según la escala', tone: 'success', recommendation: 'Mantener cuidados básicos de la piel y reevaluar si cambia la condición.' },
      { min: 15, max: 18, label: 'Riesgo leve', tone: 'warning', recommendation: 'Cuidados básicos reforzados, hidratación y reevaluación periódica.' },
      { min: 13, max: 14, label: 'Riesgo moderado', tone: 'warning', recommendation: 'Cambios de posición, superficie de apoyo, nutrición y cuidado de la piel.' },
      { min: 10, max: 12, label: 'Riesgo alto', tone: 'danger', recommendation: 'Protocolo de prevención, cambios de posición frecuentes y valoración diaria de la piel.' },
      { min: 6, max: 9, label: 'Riesgo muy alto', tone: 'danger', recommendation: 'Medidas preventivas intensivas y revisión de la piel en cada turno.' },
    ],
    scoringNote: 'El puntaje máximo real es 23 (24 si se suma 4 en fricción, valor no previsto en la escala original). Registra la puntuación de cada subescala y las medidas implementadas.',
    calculatorSlug: 'braden',
    referenceIds: ['ref-braden', 'ref-brunner'],
    reviewedAt: REV,
  },
  {
    slug: 'apgar',
    name: 'APGAR',
    fullName: 'Valoración de Apgar del recién nacido',
    purpose: 'Evaluar la adaptación del recién nacido a la vida extrauterina al minuto y a los 5 minutos.',
    description: 'Cinco parámetros (color, frecuencia cardiaca, reflejos, tono muscular y respiración) con 0, 1 o 2 puntos cada uno; total de 0 a 10.',
    items: [
      {
        key: 'appearance',
        label: 'Color',
        options: [
          { label: '2 · Rosado en todo el cuerpo', points: 2 },
          { label: '1 · Acrocianosis', points: 1 },
          { label: '0 · Pálido o cianótico', points: 0 },
        ],
      },
      {
        key: 'pulse',
        label: 'Frecuencia cardiaca',
        options: [
          { label: '2 · Mayor de 100 lpm', points: 2 },
          { label: '1 · Menor de 100 lpm', points: 1 },
          { label: '0 · Ausente', points: 0 },
        ],
      },
      {
        key: 'grimace',
        label: 'Reflejos',
        options: [
          { label: '2 · Llanto o retirada activa', points: 2 },
          { label: '1 · Mueca o retirada débil', points: 1 },
          { label: '0 · Sin respuesta', points: 0 },
        ],
      },
      {
        key: 'activity',
        label: 'Tono muscular',
        options: [
          { label: '2 · Movimiento activo', points: 2 },
          { label: '1 · Alguna flexión', points: 1 },
          { label: '0 · Flácido', points: 0 },
        ],
      },
      {
        key: 'respiration',
        label: 'Respiración',
        options: [
          { label: '2 · Llanto vigoroso', points: 2 },
          { label: '1 · Lento o irregular', points: 1 },
          { label: '0 · Apnea', points: 0 },
        ],
      },
    ],
    bands: [
      { min: 7, max: 10, label: 'Sin depresión al nacer', tone: 'success', recommendation: 'Cuidados de rutina del recién nacido y registro del APGAR a los 5 minutos.' },
      { min: 4, max: 6, label: 'Depresión moderada', tone: 'warning', recommendation: 'Mantener reanimación y valoración continua según el protocolo neonatal; repetir el APGAR.' },
      { min: 0, max: 3, label: 'Depresión severa', tone: 'danger', recommendation: 'Reanimación inmediata según el protocolo neonatal y reevaluación frecuente.' },
    ],
    scoringNote: 'El APGAR no decide el inicio de la reanimación; evalúa la respuesta. Regístralo al minuto y a los 5 minutos, y repítelo hasta los 20 minutos si el puntaje es bajo, según el protocolo.',
    calculatorSlug: 'apgar',
    referenceIds: ['ref-apgar', 'ref-pals'],
    reviewedAt: REV,
  },
  {
    slug: 'eva',
    name: 'EVA',
    fullName: 'Escala visual analógica del dolor',
    purpose: 'Medir la intensidad del dolor percibido por el paciente y evaluar la respuesta al tratamiento.',
    description: 'Línea de 0 a 10 cm donde el paciente señala su dolor: 0 es sin dolor y 10 el peor dolor imaginable. En pacientes que no pueden comunicarse se usan escalas conductuales validadas (p. ej., PAINAD o FLACC).',
    items: [
      {
        key: 'intensity',
        label: 'Intensidad del dolor percibida (0–10)',
        options: [
          { label: '0 · Sin dolor', points: 0 },
          { label: '1–3 · Dolor leve', points: 2 },
          { label: '4–6 · Dolor moderado', points: 5 },
          { label: '7–10 · Dolor severo', points: 8 },
        ],
      },
    ],
    bands: [
      { min: 0, max: 0, label: 'Sin dolor', tone: 'success', recommendation: 'Mantener confort y reevaluar según necesidad.' },
      { min: 1, max: 3, label: 'Dolor leve', tone: 'neutral', recommendation: 'Medidas no farmacológicas y analgesia indicada según la causa.' },
      { min: 4, max: 6, label: 'Dolor moderado', tone: 'warning', recommendation: 'Administrar la analgesia prescrita y reevaluar la respuesta; avisar si no mejora.' },
      { min: 7, max: 10, label: 'Dolor severo', tone: 'danger', recommendation: 'Avisar al médico, administrar analgesia según indicación y reevaluar con frecuencia.' },
    ],
    scoringNote: 'El dolor es el quinto signo vital: se valora con la expresión del paciente, en reposo y con el movimiento, y se registra su respuesta a la intervención. En pediatría o pacientes no comunicativos utiliza la escala validada correspondiente.',
    calculatorSlug: null,
    referenceIds: ['ref-potter', 'ref-brunner'],
    reviewedAt: REV,
  },
];
