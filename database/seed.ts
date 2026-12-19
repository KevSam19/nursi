import type { SQLiteDatabase } from 'expo-sqlite';
import { subjects } from '@/content/academia';
import { references } from '@/content/references';
import { diseases, medications, procedures, scales } from '@/content/library';
import { achievementSeed } from '@/content/achievements';
import { nowIso } from '@/utils/id';

/** Versión del paquete de contenido educativo empaquetado con la app. */
export const CONTENT_VERSION = 1;
export const CONTENT_KEY = 'nursi.seed';

/**
 * Siembra el contenido educativo de forma IDEMPOTENTE.
 *
 * - Usa UPSERT (ON CONFLICT DO UPDATE), nunca INSERT OR REPLACE: así las
 *   actualizaciones de contenido no borran el progreso del usuario ni sus
 *   favoritos, porque las filas referenciadas conservan su id.
 * - Solo se ejecuta si content_versions indica una versión anterior.
 */
export async function seedContent(db: SQLiteDatabase): Promise<boolean> {
  const current = await db.getFirstAsync<{ version: number }>(
    'SELECT version FROM content_versions WHERE content_key = ?',
    [CONTENT_KEY],
  );
  if ((current?.version ?? 0) >= CONTENT_VERSION) return false;

  await db.withTransactionAsync(async () => {
    for (const ref of references) {
      await db.runAsync(
        `INSERT INTO "references" (id, citation, source, year, url, kind) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET citation = excluded.citation, source = excluded.source, year = excluded.year, url = excluded.url, kind = excluded.kind`,
        [ref.id, ref.citation, ref.source, ref.year, ref.url ?? null, ref.kind],
      );
    }

    for (const [subjectIdx, subject] of subjects.entries()) {
      const subjectId = `subject_${subject.slug}`;
      await db.runAsync(
        `INSERT INTO subjects (id, slug, title, description, area, icon, color, order_index, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET title = excluded.title, description = excluded.description, area = excluded.area,
           icon = excluded.icon, color = excluded.color, order_index = excluded.order_index, updated_at = excluded.updated_at`,
        [subjectId, subject.slug, subject.title, subject.description, subject.area, subject.icon, subject.color, subjectIdx, nowIso()],
      );

      const quizId = `quiz_subject_${subject.slug}`;
      const subjectQuestionCount = subject.lessons.reduce((total, lesson) => total + lesson.questions.length, 0);
      await db.runAsync(
        `INSERT INTO quizzes (id, subject_id, lesson_id, title, description, question_count, pass_score, created_at)
         VALUES (?, ?, NULL, ?, ?, ?, 70, ?)
         ON CONFLICT(id) DO UPDATE SET title = excluded.title, description = excluded.description, question_count = excluded.question_count`,
        [quizId, subjectId, `Examen de ${subject.title}`, `Preguntas de todas las lecciones de ${subject.title}.`, subjectQuestionCount, nowIso()],
      );

      for (const [lessonIdx, lesson] of subject.lessons.entries()) {
        const lessonId = `lesson_${subject.slug}_${lesson.slug}`;
        const topicId = `topic_${lessonId}`;
        await db.runAsync(
          `INSERT INTO lessons (id, subject_id, slug, title, intro, objectives, content, key_concepts, example, estimated_minutes, order_index, reviewed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(subject_id, slug) DO UPDATE SET title = excluded.title, intro = excluded.intro, objectives = excluded.objectives,
             content = excluded.content, key_concepts = excluded.key_concepts, example = excluded.example,
             estimated_minutes = excluded.estimated_minutes, order_index = excluded.order_index, reviewed_at = excluded.reviewed_at`,
          [
            lessonId,
            subjectId,
            lesson.slug,
            lesson.title,
            lesson.intro,
            JSON.stringify(lesson.objectives),
            JSON.stringify(lesson.content),
            JSON.stringify(lesson.keyConcepts),
            lesson.example,
            lesson.estimatedMinutes,
            lessonIdx,
            lesson.reviewedAt,
          ],
        );
        await db.runAsync(
          `INSERT INTO topics (id, subject_id, parent_id, name, description, order_index) VALUES (?, ?, NULL, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET name = excluded.name, description = excluded.description, order_index = excluded.order_index`,
          [topicId, subjectId, lesson.title, lesson.intro.slice(0, 140), lessonIdx],
        );

        const lessonQuizId = `quiz_lesson_${lessonId}`;
        await db.runAsync(
          `INSERT INTO quizzes (id, subject_id, lesson_id, title, description, question_count, pass_score, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 70, ?)
           ON CONFLICT(id) DO UPDATE SET title = excluded.title, description = excluded.description, question_count = excluded.question_count`,
          [lessonQuizId, subjectId, lessonId, `Quiz: ${lesson.title}`, `Comprueba tu comprensión de "${lesson.title}".`, lesson.questions.length, nowIso()],
        );

        for (const [qIdx, question] of lesson.questions.entries()) {
          const questionId = `question_${lessonId}_${qIdx}`;
          await db.runAsync(
            `INSERT INTO questions (id, subject_id, lesson_id, topic_id, prompt, type, options, correct_index, explanation, difficulty, reviewed_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET prompt = excluded.prompt, type = excluded.type, options = excluded.options,
               correct_index = excluded.correct_index, explanation = excluded.explanation, difficulty = excluded.difficulty, reviewed_at = excluded.reviewed_at`,
            [
              questionId,
              subjectId,
              lessonId,
              topicId,
              question.prompt,
              question.type,
              JSON.stringify(question.options),
              question.correctIndex,
              question.explanation,
              question.difficulty,
              lesson.reviewedAt,
            ],
          );
        }

        for (const [cIdx, concept] of lesson.keyConcepts.entries()) {
          const cardId = `card_${lessonId}_${cIdx}`;
          await db.runAsync(
            `INSERT INTO flashcards (id, subject_id, lesson_id, front, back, hint, order_index) VALUES (?, ?, ?, ?, ?, NULL, ?)
             ON CONFLICT(id) DO UPDATE SET front = excluded.front, back = excluded.back, order_index = excluded.order_index`,
            [cardId, subjectId, lessonId, concept.term, concept.definition, cIdx],
          );
        }
      }
    }

    for (const med of medications) {
      const medId = `med_${med.slug}`;
      await db.runAsync(
        `INSERT INTO medications (id, slug, generic_name, brand_names, presentations, pharmacological_group, indications, mechanism,
           adverse_reactions, precautions, interactions, nursing_care, routes, adult_dose, reference_ids, reviewed_at, content_version)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET generic_name = excluded.generic_name, brand_names = excluded.brand_names,
           presentations = excluded.presentations, pharmacological_group = excluded.pharmacological_group, indications = excluded.indications,
           mechanism = excluded.mechanism, adverse_reactions = excluded.adverse_reactions, precautions = excluded.precautions,
           interactions = excluded.interactions, nursing_care = excluded.nursing_care, routes = excluded.routes, adult_dose = excluded.adult_dose,
           reference_ids = excluded.reference_ids, reviewed_at = excluded.reviewed_at, content_version = excluded.content_version`,
        [
          medId,
          med.slug,
          med.genericName,
          JSON.stringify(med.brandNames),
          JSON.stringify(med.presentations),
          med.group,
          med.indications,
          med.mechanism,
          med.adverseReactions,
          med.precautions,
          med.interactions,
          med.nursingCare,
          JSON.stringify(med.routes),
          med.adultDose ?? null,
          JSON.stringify(med.referenceIds),
          med.reviewedAt,
          CONTENT_VERSION,
        ],
      );
      for (const [i, contra] of med.contraindications.entries()) {
        await db.runAsync(
          `INSERT INTO contraindications (id, medication_id, type, description, reference_id) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET type = excluded.type, description = excluded.description, reference_id = excluded.reference_id`,
          [`contra_${med.slug}_${i}`, medId, contra.type, contra.description, med.referenceIds[0] ?? null],
        );
      }
    }

    for (const disease of diseases) {
      await db.runAsync(
        `INSERT INTO diseases (id, slug, name, category, definition, causes, risk_factors, signs_symptoms, nursing_assessment,
           nursing_care, prevention, complications, when_to_refer, reference_ids, reviewed_at, content_version)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET name = excluded.name, category = excluded.category, definition = excluded.definition,
           causes = excluded.causes, risk_factors = excluded.risk_factors, signs_symptoms = excluded.signs_symptoms,
           nursing_assessment = excluded.nursing_assessment, nursing_care = excluded.nursing_care, prevention = excluded.prevention,
           complications = excluded.complications, when_to_refer = excluded.when_to_refer, reference_ids = excluded.reference_ids,
           reviewed_at = excluded.reviewed_at, content_version = excluded.content_version`,
        [
          `disease_${disease.slug}`,
          disease.slug,
          disease.name,
          disease.category,
          disease.definition,
          disease.causes,
          JSON.stringify(disease.riskFactors),
          JSON.stringify(disease.signsSymptoms),
          disease.nursingAssessment,
          disease.nursingCare,
          disease.prevention,
          disease.complications,
          disease.whenToRefer,
          JSON.stringify(disease.referenceIds),
          disease.reviewedAt,
          CONTENT_VERSION,
        ],
      );
    }

    for (const proc of procedures) {
      await db.runAsync(
        `INSERT INTO procedures (id, slug, name, category, objective, indications, contraindications, material, preparation, steps,
           precautions, aftercare, reference_ids, reviewed_at, content_version)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET name = excluded.name, category = excluded.category, objective = excluded.objective,
           indications = excluded.indications, contraindications = excluded.contraindications, material = excluded.material,
           preparation = excluded.preparation, steps = excluded.steps, precautions = excluded.precautions, aftercare = excluded.aftercare,
           reference_ids = excluded.reference_ids, reviewed_at = excluded.reviewed_at, content_version = excluded.content_version`,
        [
          `proc_${proc.slug}`,
          proc.slug,
          proc.name,
          proc.category,
          proc.objective,
          JSON.stringify(proc.indications),
          JSON.stringify(proc.contraindications),
          JSON.stringify(proc.material),
          JSON.stringify(proc.preparation),
          JSON.stringify(proc.steps),
          JSON.stringify(proc.precautions),
          JSON.stringify(proc.aftercare),
          JSON.stringify(proc.referenceIds),
          proc.reviewedAt,
          CONTENT_VERSION,
        ],
      );
    }

    for (const scale of scales) {
      await db.runAsync(
        `INSERT INTO clinical_scales (id, slug, name, full_name, purpose, description, items, bands, scoring_note, calculator_slug, reference_ids, reviewed_at, content_version)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET name = excluded.name, full_name = excluded.full_name, purpose = excluded.purpose,
           description = excluded.description, items = excluded.items, bands = excluded.bands, scoring_note = excluded.scoring_note,
           calculator_slug = excluded.calculator_slug, reference_ids = excluded.reference_ids, reviewed_at = excluded.reviewed_at,
           content_version = excluded.content_version`,
        [
          `scale_${scale.slug}`,
          scale.slug,
          scale.name,
          scale.fullName,
          scale.purpose,
          scale.description,
          JSON.stringify(scale.items),
          JSON.stringify(scale.bands),
          scale.scoringNote,
          scale.calculatorSlug,
          JSON.stringify(scale.referenceIds),
          scale.reviewedAt,
          CONTENT_VERSION,
        ],
      );
    }

    for (const ach of achievementSeed) {
      await db.runAsync(
        `INSERT INTO achievements (id, slug, title, description, icon, xp_reward, criteria, secret) VALUES (?, ?, ?, ?, ?, ?, ?, 0)
         ON CONFLICT(slug) DO UPDATE SET title = excluded.title, description = excluded.description, icon = excluded.icon,
           xp_reward = excluded.xp_reward, criteria = excluded.criteria`,
        [`ach_${ach.slug}`, ach.slug, ach.title, ach.description, ach.icon, ach.xpReward, JSON.stringify(ach.criterion)],
      );
    }

    await db.runAsync(
      `INSERT INTO content_versions (content_key, version, applied_at, notes) VALUES (?, ?, ?, ?)
       ON CONFLICT(content_key) DO UPDATE SET version = excluded.version, applied_at = excluded.applied_at, notes = excluded.notes`,
      [CONTENT_KEY, CONTENT_VERSION, nowIso(), `Contenido NURSI v${CONTENT_VERSION}`],
    );
  });

  return true;
}
