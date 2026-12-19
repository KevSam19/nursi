export type AchievementCriterion =
  | { type: 'lessons_completed'; count: number }
  | { type: 'quizzes_passed'; count: number }
  | { type: 'notes_created'; count: number }
  | { type: 'practice_hours'; hours: number }
  | { type: 'practice_count'; count: number }
  | { type: 'saved_calculations'; count: number }
  | { type: 'streak_days'; days: number }
  | { type: 'favorites_distinct_types'; count: number }
  | { type: 'cards_reviewed'; count: number };

export type SeedAchievement = {
  slug: string;
  title: string;
  description: string;
  icon: string;
  xpReward: number;
  criterion: AchievementCriterion;
};

export const achievementSeed: SeedAchievement[] = [
  { slug: 'primer-paso', title: 'Primer paso', description: 'Completa tu primera lección.', icon: 'footsteps-outline', xpReward: 50, criterion: { type: 'lessons_completed', count: 1 } },
  { slug: 'mente-curiosa', title: 'Mente curiosa', description: 'Completa 5 lecciones.', icon: 'bulb-outline', xpReward: 150, criterion: { type: 'lessons_completed', count: 5 } },
  { slug: 'primer-examen', title: 'Primer examen aprobado', description: 'Aprueba un examen con calificación suficiente.', icon: 'checkmark-done-outline', xpReward: 80, criterion: { type: 'quizzes_passed', count: 1 } },
  { slug: 'examinador', title: 'Examinador constante', description: 'Aprueba 5 exámenes.', icon: 'school-outline', xpReward: 180, criterion: { type: 'quizzes_passed', count: 5 } },
  { slug: 'pluma-propia', title: 'Pluma propia', description: 'Escribe tu primer apunte.', icon: 'create-outline', xpReward: 30, criterion: { type: 'notes_created', count: 1 } },
  { slug: 'primera-guardia', title: 'Primera guardia', description: 'Registra tu primera práctica o procedimiento.', icon: 'medkit-outline', xpReward: 40, criterion: { type: 'practice_count', count: 1 } },
  { slug: 'diez-horas', title: 'Diez horas de cuidado', description: 'Acumula 10 horas de práctica registradas.', icon: 'time-outline', xpReward: 140, criterion: { type: 'practice_hours', hours: 10 } },
  { slug: 'calculadora-en-mano', title: 'Calculadora en mano', description: 'Guarda tu primer cálculo clínico.', icon: 'calculator-outline', xpReward: 30, criterion: { type: 'saved_calculations', count: 1 } },
  { slug: 'racha-3', title: 'Racha encendida', description: 'Mantén 3 días seguidos de actividad.', icon: 'flame-outline', xpReward: 80, criterion: { type: 'streak_days', days: 3 } },
  { slug: 'racha-7', title: 'Semana de pulso', description: 'Mantén 7 días seguidos de actividad.', icon: 'bonfire-outline', xpReward: 160, criterion: { type: 'streak_days', days: 7 } },
  { slug: 'coleccionista', title: 'Colección clínica', description: 'Guarda favoritos de 4 tipos distintos de contenido.', icon: 'star-outline', xpReward: 60, criterion: { type: 'favorites_distinct_types', count: 4 } },
  { slug: 'memoria-de-acero', title: 'Memoria de acero', description: 'Repasa 50 tarjetas de memoria.', icon: 'layers-outline', xpReward: 120, criterion: { type: 'cards_reviewed', count: 50 } },
];
