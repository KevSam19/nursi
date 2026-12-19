/**
 * Esquema de NURSI (SQLite + SQLCipher).
 *
 * Separación de dominios:
 *  - Contenido educativo (subjects, lessons, questions, medications, ...): se
 *    re-siembra desde los paquetes de contenido y no contiene datos personales.
 *  - Datos personales (local_profile, notes, practice_logs, ...): siempre
 *    llevan profile_id y se eliminan en cascada con el perfil.
 *
 * Cada migración se aplica una sola vez y se registra en schema_versions.
 */
export type Migration = { version: number; name: string; statements: string[] };

const V1_PROFILE_SYSTEM: string[] = [
  `CREATE TABLE IF NOT EXISTS local_profile (
    id TEXT PRIMARY KEY NOT NULL,
    display_name TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL CHECK (role IN ('student', 'professional', 'teacher')),
    xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
    streak_days INTEGER NOT NULL DEFAULT 0 CHECK (streak_days >= 0),
    last_active_date TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS preferences (
    profile_id TEXT PRIMARY KEY NOT NULL REFERENCES local_profile(id) ON DELETE CASCADE,
    theme_mode TEXT NOT NULL DEFAULT 'system' CHECK (theme_mode IN ('light', 'dark', 'system')),
    text_scale REAL NOT NULL DEFAULT 1.0 CHECK (text_scale BETWEEN 0.85 AND 1.5),
    reduce_motion INTEGER NOT NULL DEFAULT 0 CHECK (reduce_motion IN (0, 1)),
    haptics INTEGER NOT NULL DEFAULT 1 CHECK (haptics IN (0, 1)),
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS schema_versions (
    version INTEGER PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    applied_at TEXT NOT NULL,
    checksum TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS content_versions (
    content_key TEXT PRIMARY KEY NOT NULL,
    version INTEGER NOT NULL,
    applied_at TEXT NOT NULL,
    notes TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS backup_history (
    id TEXT PRIMARY KEY NOT NULL,
    profile_id TEXT REFERENCES local_profile(id) ON DELETE SET NULL,
    kind TEXT NOT NULL CHECK (kind IN ('auto', 'pre_migration', 'export', 'restore', 'restore_pre')),
    status TEXT NOT NULL CHECK (status IN ('ok', 'failed')),
    file_label TEXT,
    size_bytes INTEGER,
    checksum TEXT,
    schema_version INTEGER,
    app_version TEXT NOT NULL,
    message TEXT,
    created_at TEXT NOT NULL
  )`,
];

const V2_CONTENT_PERSONAL: string[] = [
  // ---------------- ACADEMIA (contenido) ----------------
  `CREATE TABLE IF NOT EXISTS subjects (
    id TEXT PRIMARY KEY NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    area TEXT NOT NULL DEFAULT '',
    icon TEXT NOT NULL DEFAULT 'book-outline',
    color TEXT NOT NULL DEFAULT '#0E8C86',
    order_index INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS lessons (
    id TEXT PRIMARY KEY NOT NULL,
    subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    intro TEXT NOT NULL DEFAULT '',
    objectives TEXT NOT NULL DEFAULT '[]',
    content TEXT NOT NULL DEFAULT '[]',
    key_concepts TEXT NOT NULL DEFAULT '[]',
    example TEXT NOT NULL DEFAULT '',
    estimated_minutes INTEGER NOT NULL DEFAULT 5,
    order_index INTEGER NOT NULL DEFAULT 0,
    reviewed_at TEXT,
    UNIQUE (subject_id, slug)
  )`,
  `CREATE TABLE IF NOT EXISTS topics (
    id TEXT PRIMARY KEY NOT NULL,
    subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    parent_id TEXT REFERENCES topics(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    order_index INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS questions (
    id TEXT PRIMARY KEY NOT NULL,
    subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    lesson_id TEXT REFERENCES lessons(id) ON DELETE CASCADE,
    topic_id TEXT REFERENCES topics(id) ON DELETE SET NULL,
    prompt TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('mcq', 'true_false')),
    options TEXT NOT NULL,
    correct_index INTEGER NOT NULL CHECK (correct_index >= 0),
    explanation TEXT NOT NULL DEFAULT '',
    difficulty INTEGER NOT NULL DEFAULT 1 CHECK (difficulty BETWEEN 1 AND 3),
    reviewed_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS quizzes (
    id TEXT PRIMARY KEY NOT NULL,
    subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    lesson_id TEXT REFERENCES lessons(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    question_count INTEGER NOT NULL DEFAULT 10,
    pass_score INTEGER NOT NULL DEFAULT 70 CHECK (pass_score BETWEEN 0 AND 100),
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS quiz_attempts (
    id TEXT PRIMARY KEY NOT NULL,
    profile_id TEXT NOT NULL REFERENCES local_profile(id) ON DELETE CASCADE,
    quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    started_at TEXT NOT NULL,
    finished_at TEXT,
    score INTEGER CHECK (score BETWEEN 0 AND 100),
    total INTEGER NOT NULL DEFAULT 0,
    correct INTEGER NOT NULL DEFAULT 0,
    answers TEXT NOT NULL DEFAULT '[]',
    weak_topics TEXT NOT NULL DEFAULT '[]',
    duration_sec INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS study_progress (
    profile_id TEXT NOT NULL REFERENCES local_profile(id) ON DELETE CASCADE,
    lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed')),
    progress INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
    last_block INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    completed_at TEXT,
    PRIMARY KEY (profile_id, lesson_id)
  )`,
  `CREATE TABLE IF NOT EXISTS flashcards (
    id TEXT PRIMARY KEY NOT NULL,
    subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    lesson_id TEXT REFERENCES lessons(id) ON DELETE CASCADE,
    front TEXT NOT NULL,
    back TEXT NOT NULL,
    hint TEXT,
    order_index INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS flashcard_progress (
    profile_id TEXT NOT NULL REFERENCES local_profile(id) ON DELETE CASCADE,
    card_id TEXT NOT NULL REFERENCES flashcards(id) ON DELETE CASCADE,
    ease REAL NOT NULL DEFAULT 2.5,
    interval_days INTEGER NOT NULL DEFAULT 0,
    due_at TEXT,
    reviews INTEGER NOT NULL DEFAULT 0,
    lapses INTEGER NOT NULL DEFAULT 0,
    last_grade INTEGER CHECK (last_grade BETWEEN 0 AND 3),
    last_reviewed_at TEXT,
    PRIMARY KEY (profile_id, card_id)
  )`,

  // ---------------- BIBLIOTECA (contenido) ----------------
  `CREATE TABLE IF NOT EXISTS "references" (
    id TEXT PRIMARY KEY NOT NULL,
    citation TEXT NOT NULL,
    source TEXT NOT NULL,
    year INTEGER,
    url TEXT,
    kind TEXT NOT NULL DEFAULT 'libro'
  )`,
  `CREATE TABLE IF NOT EXISTS medications (
    id TEXT PRIMARY KEY NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    generic_name TEXT NOT NULL,
    brand_names TEXT NOT NULL DEFAULT '[]',
    presentations TEXT NOT NULL DEFAULT '[]',
    pharmacological_group TEXT NOT NULL,
    indications TEXT NOT NULL,
    mechanism TEXT NOT NULL,
    adverse_reactions TEXT NOT NULL,
    precautions TEXT NOT NULL,
    interactions TEXT NOT NULL,
    nursing_care TEXT NOT NULL,
    routes TEXT NOT NULL DEFAULT '[]',
    adult_dose TEXT,
    reference_ids TEXT NOT NULL DEFAULT '[]',
    reviewed_at TEXT,
    content_version INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS contraindications (
    id TEXT PRIMARY KEY NOT NULL,
    medication_id TEXT NOT NULL REFERENCES medications(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('absolute', 'relative', 'precaution')),
    description TEXT NOT NULL,
    reference_id TEXT REFERENCES "references"(id) ON DELETE SET NULL
  )`,
  `CREATE TABLE IF NOT EXISTS diseases (
    id TEXT PRIMARY KEY NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT '',
    definition TEXT NOT NULL,
    causes TEXT NOT NULL,
    risk_factors TEXT NOT NULL DEFAULT '[]',
    signs_symptoms TEXT NOT NULL DEFAULT '[]',
    nursing_assessment TEXT NOT NULL,
    nursing_care TEXT NOT NULL,
    prevention TEXT NOT NULL,
    complications TEXT NOT NULL,
    when_to_refer TEXT NOT NULL,
    reference_ids TEXT NOT NULL DEFAULT '[]',
    reviewed_at TEXT,
    content_version INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS procedures (
    id TEXT PRIMARY KEY NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT '',
    objective TEXT NOT NULL,
    indications TEXT NOT NULL DEFAULT '[]',
    contraindications TEXT NOT NULL DEFAULT '[]',
    material TEXT NOT NULL DEFAULT '[]',
    preparation TEXT NOT NULL DEFAULT '[]',
    steps TEXT NOT NULL DEFAULT '[]',
    precautions TEXT NOT NULL DEFAULT '[]',
    aftercare TEXT NOT NULL DEFAULT '[]',
    reference_ids TEXT NOT NULL DEFAULT '[]',
    reviewed_at TEXT,
    content_version INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS clinical_scales (
    id TEXT PRIMARY KEY NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    full_name TEXT NOT NULL,
    purpose TEXT NOT NULL,
    description TEXT NOT NULL,
    items TEXT NOT NULL DEFAULT '[]',
    bands TEXT NOT NULL DEFAULT '[]',
    scoring_note TEXT NOT NULL DEFAULT '',
    calculator_slug TEXT,
    reference_ids TEXT NOT NULL DEFAULT '[]',
    reviewed_at TEXT,
    content_version INTEGER NOT NULL DEFAULT 1
  )`,

  // ---------------- HERRAMIENTAS (personal) ----------------
  `CREATE TABLE IF NOT EXISTS calculator_history (
    id TEXT PRIMARY KEY NOT NULL,
    profile_id TEXT NOT NULL REFERENCES local_profile(id) ON DELETE CASCADE,
    calculator_slug TEXT NOT NULL,
    inputs TEXT NOT NULL DEFAULT '{}',
    result TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS saved_calculations (
    id TEXT PRIMARY KEY NOT NULL,
    profile_id TEXT NOT NULL REFERENCES local_profile(id) ON DELETE CASCADE,
    calculator_slug TEXT NOT NULL,
    label TEXT NOT NULL DEFAULT '',
    inputs TEXT NOT NULL DEFAULT '{}',
    result TEXT NOT NULL DEFAULT '{}',
    note TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS clinical_records (
    id TEXT PRIMARY KEY NOT NULL,
    profile_id TEXT NOT NULL REFERENCES local_profile(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'simulation' CHECK (category IN ('simulation', 'practice')),
    data TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,

  // ---------------- ORGANIZACIÓN (personal) ----------------
  `CREATE TABLE IF NOT EXISTS practice_logs (
    id TEXT PRIMARY KEY NOT NULL,
    profile_id TEXT NOT NULL REFERENCES local_profile(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('practice', 'procedure')),
    procedure_id TEXT REFERENCES procedures(id) ON DELETE SET NULL,
    subject_id TEXT REFERENCES subjects(id) ON DELETE SET NULL,
    performed_at TEXT NOT NULL,
    hours REAL NOT NULL CHECK (hours > 0 AND hours <= 24),
    setting TEXT NOT NULL DEFAULT '',
    reflection TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY NOT NULL,
    profile_id TEXT NOT NULL REFERENCES local_profile(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    subject_id TEXT REFERENCES subjects(id) ON DELETE SET NULL,
    lesson_id TEXT REFERENCES lessons(id) ON DELETE SET NULL,
    tags TEXT NOT NULL DEFAULT '[]',
    pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS favorites (
    id TEXT PRIMARY KEY NOT NULL,
    profile_id TEXT NOT NULL REFERENCES local_profile(id) ON DELETE CASCADE,
    entity_type TEXT NOT NULL CHECK (entity_type IN ('medication', 'disease', 'procedure', 'scale', 'lesson', 'subject', 'note')),
    entity_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (profile_id, entity_type, entity_id)
  )`,
  `CREATE TABLE IF NOT EXISTS achievements (
    id TEXT PRIMARY KEY NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT 'ribbon-outline',
    xp_reward INTEGER NOT NULL DEFAULT 50,
    criteria TEXT NOT NULL DEFAULT '{}',
    secret INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS earned_achievements (
    profile_id TEXT NOT NULL REFERENCES local_profile(id) ON DELETE CASCADE,
    achievement_id TEXT NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
    earned_at TEXT NOT NULL,
    PRIMARY KEY (profile_id, achievement_id)
  )`,
  `CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY NOT NULL,
    profile_id TEXT NOT NULL REFERENCES local_profile(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    due_at TEXT,
    subject_id TEXT REFERENCES subjects(id) ON DELETE SET NULL,
    priority INTEGER NOT NULL DEFAULT 2 CHECK (priority BETWEEN 1 AND 3),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'done')),
    xp_reward INTEGER NOT NULL DEFAULT 10 CHECK (xp_reward >= 0),
    completed_at TEXT,
    created_at TEXT NOT NULL
  )`,
];

const V3_INDEXES: string[] = [
  'CREATE INDEX IF NOT EXISTS idx_lessons_subject ON lessons(subject_id, order_index)',
  'CREATE INDEX IF NOT EXISTS idx_topics_subject ON topics(subject_id)',
  'CREATE INDEX IF NOT EXISTS idx_questions_subject ON questions(subject_id)',
  'CREATE INDEX IF NOT EXISTS idx_questions_lesson ON questions(lesson_id)',
  'CREATE INDEX IF NOT EXISTS idx_quiz_attempts_profile ON quiz_attempts(profile_id, finished_at)',
  'CREATE INDEX IF NOT EXISTS idx_study_progress_profile ON study_progress(profile_id, status)',
  'CREATE INDEX IF NOT EXISTS idx_flashcard_progress_due ON flashcard_progress(profile_id, due_at)',
  'CREATE INDEX IF NOT EXISTS idx_flashcards_subject ON flashcards(subject_id)',
  'CREATE INDEX IF NOT EXISTS idx_contraindications_med ON contraindications(medication_id)',
  'CREATE INDEX IF NOT EXISTS idx_calc_history_profile ON calculator_history(profile_id, created_at)',
  'CREATE INDEX IF NOT EXISTS idx_saved_calc_profile ON saved_calculations(profile_id, created_at)',
  'CREATE INDEX IF NOT EXISTS idx_practice_profile ON practice_logs(profile_id, performed_at)',
  'CREATE INDEX IF NOT EXISTS idx_notes_profile ON notes(profile_id, updated_at)',
  'CREATE INDEX IF NOT EXISTS idx_favorites_profile ON favorites(profile_id, entity_type)',
  'CREATE INDEX IF NOT EXISTS idx_tasks_profile ON tasks(profile_id, status, due_at)',
  'CREATE INDEX IF NOT EXISTS idx_backup_history_created ON backup_history(created_at)',
];

export const MIGRATIONS: Migration[] = [
  { version: 1, name: 'identidad_y_sistema', statements: V1_PROFILE_SYSTEM },
  { version: 2, name: 'academia_biblioteca_herramientas_organizacion', statements: V2_CONTENT_PERSONAL },
  { version: 3, name: 'indices_de_rendimiento', statements: V3_INDEXES },
];

export const LATEST_SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1]?.version ?? 0;
export const APP_VERSION = '1.2.1';
