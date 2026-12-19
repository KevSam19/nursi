export type SeedContraindication = {
  type: 'absolute' | 'relative' | 'precaution';
  description: string;
};

export type SeedMedication = {
  slug: string;
  genericName: string;
  brandNames: string[];
  presentations: string[];
  group: string;
  indications: string;
  mechanism: string;
  adverseReactions: string;
  precautions: string;
  interactions: string;
  nursingCare: string;
  routes: string[];
  adultDose?: string;
  contraindications: SeedContraindication[];
  referenceIds: string[];
  reviewedAt: string;
};

export type SeedDisease = {
  slug: string;
  name: string;
  category: string;
  definition: string;
  causes: string;
  riskFactors: string[];
  signsSymptoms: string[];
  nursingAssessment: string;
  nursingCare: string;
  prevention: string;
  complications: string;
  whenToRefer: string;
  referenceIds: string[];
  reviewedAt: string;
};

export type SeedProcedure = {
  slug: string;
  name: string;
  category: string;
  objective: string;
  indications: string[];
  contraindications: string[];
  material: string[];
  preparation: string[];
  steps: string[];
  precautions: string[];
  aftercare: string[];
  referenceIds: string[];
  reviewedAt: string;
};

export type ScaleItem = {
  key: string;
  label: string;
  options: { label: string; points: number }[];
};

export type ScaleBand = {
  min: number;
  max: number;
  label: string;
  tone: 'success' | 'warning' | 'danger' | 'neutral';
  recommendation: string;
};

export type SeedScale = {
  slug: string;
  name: string;
  fullName: string;
  purpose: string;
  description: string;
  items: ScaleItem[];
  bands: ScaleBand[];
  scoringNote: string;
  calculatorSlug: string | null;
  referenceIds: string[];
  reviewedAt: string;
};
