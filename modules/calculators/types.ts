export type CalculatorCategory = 'goteo' | 'dosis' | 'escalas' | 'antropometria' | 'conversion' | 'liquidos';

export type FieldOption = { label: string; value: string };

export type CalculatorField = {
  key: string;
  label: string;
  unit?: string;
  kind: 'number' | 'select';
  placeholder?: string;
  options?: FieldOption[];
  defaultValue?: string;
  help?: string;
};

export type ResultLine = { label: string; value: string; unit?: string };

export type CalculatorOutput = {
  primary: ResultLine;
  details: ResultLine[];
  warnings: string[];
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
};

export type CalculatorDef = {
  slug: string;
  name: string;
  short: string;
  category: CalculatorCategory;
  icon: string;
  formula: string;
  procedure: string[];
  notes: string[];
  fields: CalculatorField[];
  compute: (inputs: Record<string, string>) => CalculatorOutput;
  references: string[];
};

export type CalculatorCategoryInfo = {
  key: CalculatorCategory;
  title: string;
  description: string;
};

export const calculatorCategories: CalculatorCategoryInfo[] = [
  { key: 'goteo', title: 'Goteo y venoclisis', description: 'Velocidad de infusión y tiempos.' },
  { key: 'dosis', title: 'Dosis y diluciones', description: 'Cálculo de dosis pediátricas y adultas.' },
  { key: 'escalas', title: 'Escalas clínicas', description: 'Glasgow, Braden y APGAR.' },
  { key: 'antropometria', title: 'Antropometría', description: 'Índice de masa corporal.' },
  { key: 'conversion', title: 'Conversión de unidades', description: 'Masa, volumen y temperatura.' },
  { key: 'liquidos', title: 'Balance hídrico', description: 'Ingresos, egresos y balance.' },
];
