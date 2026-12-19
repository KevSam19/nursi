export type ContentBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; title?: string; items: string[] }
  | { kind: 'callout'; tone: 'info' | 'warning' | 'tip'; title: string; text: string }
  | { kind: 'steps'; title?: string; items: string[] };

export type KeyConcept = { term: string; definition: string };

export type SeedQuestion = {
  prompt: string;
  type: 'mcq' | 'true_false';
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: 1 | 2 | 3;
};

export type SeedLesson = {
  slug: string;
  title: string;
  intro: string;
  objectives: string[];
  content: ContentBlock[];
  keyConcepts: KeyConcept[];
  example: string;
  estimatedMinutes: number;
  reviewedAt: string;
  referenceIds: string[];
  questions: SeedQuestion[];
};

export type SeedSubject = {
  slug: string;
  title: string;
  description: string;
  area: string;
  icon: string;
  color: string;
  lessons: SeedLesson[];
};

export type SeedReference = {
  id: string;
  citation: string;
  source: string;
  year: number;
  url?: string;
  kind: 'norma' | 'libro' | 'articulo' | 'guia' | 'organismo';
};

export type SeedFlashcard = { subjectSlug: string; lessonSlug: string; front: string; back: string; hint?: string };
