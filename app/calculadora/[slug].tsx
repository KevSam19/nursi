import React, { useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { getCalculator, type CalculatorDef, type CalculatorOutput, calculatorCategories } from '@/modules/calculators';
import { ValidationError } from '@/utils/validation';
import { useProfileStore } from '@/stores/useProfile';
import { getDb, recordCalculation, saveCalculation } from '@/database';
import {
  AppButton,
  Card,
  Chip,
  EmptyState,
  Field,
  InfoNote,
  Screen,
  ScreenHeader,
  SectionTitle,
  Txt,
  type IoniconName,
} from '@/components/ui';
import { celebrateAchievements } from '@/stores/usePulsi';
import { tapFeedback } from '@/utils/haptics';


function initialValues(def: CalculatorDef): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of def.fields) {
    values[field.key] = field.defaultValue ?? (field.kind === 'select' ? field.options?.[0]?.value ?? '' : '');
  }
  return values;
}

function toneColor(tone: CalculatorOutput['tone'], colors: ReturnType<typeof useTheme>['colors']): string {
  if (tone === 'success') return colors.success;
  if (tone === 'warning') return colors.warning;
  if (tone === 'danger') return colors.danger;
  return colors.primary;
}

export default function CalculadoraScreen() {
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ slug: string }>();
  const slug = typeof params.slug === 'string' ? params.slug : '';
  const def = useMemo(() => getCalculator(slug), [slug]);
  const category = calculatorCategories.find((c) => c.key === def?.category);

  const [values, setValues] = useState<Record<string, string>>(() => (def ? initialValues(def) : {}));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [result, setResult] = useState<CalculatorOutput | null>(null);
  const [showSave, setShowSave] = useState(false);
  const [label, setLabel] = useState('');
  const [note, setNote] = useState('');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  if (!def) {
    return (
      <Screen header={<ScreenHeader title="Calculadora" />}>
        <EmptyState
          icon="calculator-outline"
          title="Calculadora no encontrada"
          message="La calculadora que buscas no está disponible. Regresa a Herramientas para ver las disponibles."
          actionLabel="Ir a Herramientas"
          onAction={() => router.replace('/(tabs)/herramientas')}
        />
      </Screen>
    );
  }

  const setField = (key: string, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setGeneralError(null);
    setSavedMessage(null);
  };

  const calculate = async () => {
    setErrors({});
    setGeneralError(null);
    setSavedMessage(null);
    let output: CalculatorOutput;
    try {
      output = def.compute(values);
    } catch (err) {
      if (err instanceof ValidationError) {
        setGeneralError(err.message);
        if (err.field) setErrors({ [err.field]: err.message });
      } else {
        setGeneralError(err instanceof Error ? err.message : 'No se pudo calcular. Revisa los datos.');
      }
      void tapFeedback('warning');
      return;
    }
    setResult(output);
    setShowSave(false);
    setLabel('');
    setNote('');
    setSaveError(null);
    void tapFeedback(output.tone === 'danger' ? 'warning' : 'medium');
    try {
      const profile = useProfileStore.getState().profile;
      if (profile) {
        const db = await getDb();
        await recordCalculation(db, profile.id, def.slug, values, output as unknown as Record<string, unknown>);
      }
    } catch {
      // El cálculo es lo importante; si el historial no se guarda, no se bloquea el resultado.
    }
  };

  const reset = () => {
    setValues(initialValues(def));
    setErrors({});
    setGeneralError(null);
    setResult(null);
    setShowSave(false);
    setSaveError(null);
    setSavedMessage(null);
  };

  const save = async () => {
    const profile = useProfileStore.getState().profile;
    if (!profile || !result) return;
    if (!label.trim()) {
      setSaveError('Escribe una etiqueta breve para identificar este cálculo.');
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const db = await getDb();
      const { newlyEarned } = await saveCalculation(db, profile.id, {
        calculatorSlug: def.slug,
        label,
        inputs: values,
        result: result as unknown as Record<string, unknown>,
        note: note.trim() ? note : null,
      });
      void tapFeedback('success');
      setSavedMessage(`Guardado: "${label.trim()}". Puedes verlo en Mis cálculos guardados.`);
      setShowSave(false);
      celebrateAchievements(newlyEarned);
      await useProfileStore.getState().refresh();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'No se pudo guardar el cálculo.');
    } finally {
      setSaving(false);
    }
  };

  const resultColor = result ? toneColor(result.tone, theme.colors) : theme.colors.primary;

  return (
    <Screen header={<ScreenHeader title={def.name} subtitle={category?.title} />}>
      <View style={{ gap: theme.space.xs }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Chip icon={def.icon as IoniconName} label={def.name} tone="primary" />
          <Chip icon="eye-outline" label="Resultado educativo" />
        </View>
        <Txt variant="body" color="textMuted">
          {def.short}
        </Txt>
      </View>

      <Card style={{ gap: theme.space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.xs }}>
          <Ionicons name="create-outline" size={18} color={theme.colors.primary} />
          <Txt variant="subheading" weight="bold">
            Datos
          </Txt>
        </View>
        {def.fields.map((field) => {
          if (field.kind === 'select') {
            return (
              <View key={field.key} style={{ gap: 6 }}>
                <Txt variant="label" color="textMuted">
                  {field.label}
                  {field.unit ? ` (${field.unit})` : ''}
                </Txt>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {(field.options ?? []).map((option) => {
                    const selected = (values[field.key] ?? '') === option.value;
                    return (
                      <Chip
                        key={option.value}
                        label={option.label}
                        selected={selected}
                        onPress={() => setField(field.key, option.value)}
                      />
                    );
                  })}
                </View>
                {field.help ? (
                  <Txt variant="small" color="textMuted">
                    {field.help}
                  </Txt>
                ) : null}
              </View>
            );
          }
          return (
            <Field
              key={field.key}
              label={`${field.label}${field.unit ? ` (${field.unit})` : ''}`}
              value={values[field.key] ?? ''}
              onChangeText={(text) => setField(field.key, text)}
              placeholder={field.placeholder}
              keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric'}
              error={errors[field.key]}
              helper={field.help}
              returnKeyType="next"
            />
          );
        })}
        {generalError && Object.keys(errors).length === 0 ? <InfoNote tone="danger" text={generalError} /> : null}
        <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
          <AppButton label="Calcular" icon="calculator-outline" size="lg" onPress={() => void calculate()} style={{ flex: 1.5 }} />
          <AppButton label="Limpiar" icon="refresh-outline" variant="soft" size="lg" onPress={reset} style={{ flex: 1 }} />
        </View>
        <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
          Escribe números con punto o coma decimal. Ej.: 37.5
        </Txt>
      </Card>

      {result ? (
        <>
          <Card style={{ gap: theme.space.sm, borderColor: result.tone && result.tone !== 'neutral' ? resultColor : theme.colors.border, borderWidth: result.tone && result.tone !== 'neutral' ? 2 : 1 }}>
            <Txt variant="caption" color="textMuted">
              {result.primary.label}
            </Txt>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', flexWrap: 'wrap', gap: 8 }}>
              <Txt variant="display" weight="extrabold" color={resultColor} style={{ fontSize: Math.round(38 * theme.textScale) }}>
                {result.primary.value}
              </Txt>
              {result.primary.unit ? (
                <Txt variant="subheading" weight="semibold" color="textMuted" style={{ marginBottom: 6 }}>
                  {result.primary.unit}
                </Txt>
              ) : null}
            </View>
            {result.details.length > 0 ? (
              <View style={{ gap: 6, marginTop: theme.space.xs }}>
                {result.details.map((line, index) => (
                  <View key={index} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: theme.space.sm }}>
                    <Txt variant="small" color="textMuted" style={{ flex: 1 }}>
                      {line.label}
                    </Txt>
                    <Txt variant="subheading" weight="semibold" color="text">
                      {line.value}
                      {line.unit ? ` ${line.unit}` : ''}
                    </Txt>
                  </View>
                ))}
              </View>
            ) : null}
            {result.warnings.map((warning, index) => (
              <InfoNote key={index} tone="warning" text={warning} />
            ))}
          </Card>

          {savedMessage ? <InfoNote tone="success" title="Cálculo guardado" text={savedMessage} /> : null}

          {!showSave ? (
            <AppButton
              label="Guardar cálculo"
              icon="bookmark-outline"
              variant="secondary"
              fullWidth
              onPress={() => {
                setShowSave(true);
                setSavedMessage(null);
                setSaveError(null);
              }}
            />
          ) : (
            <Card style={{ gap: theme.space.sm }}>
              <Txt variant="subheading" weight="bold">
                Guardar este cálculo
              </Txt>
              <Field
                label="Etiqueta"
                placeholder="Ej. Paciente simulado, clase de hoy"
                value={label}
                onChangeText={(text) => {
                  setLabel(text);
                  setSaveError(null);
                }}
                maxLength={80}
                error={saveError}
                helper="Se guarda solo en este dispositivo. No escribas datos identificables de pacientes reales."
              />
              <Field
                label="Nota (opcional)"
                placeholder="Contexto, observaciones o lo que quieres recordar"
                value={note}
                onChangeText={setNote}
                multiline
                maxLength={300}
              />
              <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
                <AppButton label="Guardar" icon="checkmark-outline" onPress={() => void save()} loading={saving} style={{ flex: 1 }} />
                <AppButton label="Cancelar" variant="soft" onPress={() => setShowSave(false)} style={{ flex: 1 }} />
              </View>
            </Card>
          )}
        </>
      ) : null}

      <SectionTitle title="Fórmula" />
      <Card tone="alt" style={{ gap: theme.space.xs }}>
        <Txt variant="subheading" weight="semibold" color="primary">
          {def.formula}
        </Txt>
      </Card>

      <SectionTitle title="Procedimiento" />
      <Card style={{ gap: theme.space.sm }}>
        {def.procedure.map((step, index) => (
          <View key={index} style={{ flexDirection: 'row', gap: theme.space.xs, alignItems: 'flex-start' }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
              <Txt variant="caption" weight="bold" color="primary">
                {index + 1}
              </Txt>
            </View>
            <Txt variant="body" color="text" style={{ flex: 1 }}>
              {step}
            </Txt>
          </View>
        ))}
      </Card>

      {def.notes.length > 0 ? (
        <>
          <SectionTitle title="Notas de seguridad" />
          <Card tone="alt" style={{ gap: theme.space.xs }}>
            {def.notes.map((noteText, index) => (
              <View key={index} style={{ flexDirection: 'row', gap: theme.space.xs, alignItems: 'flex-start' }}>
                <Ionicons name="alert-circle-outline" size={17} color={theme.colors.warning} style={{ marginTop: 2 }} />
                <Txt variant="small" color="text" style={{ flex: 1 }}>
                  {noteText}
                </Txt>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <SectionTitle title="Referencias" />
      <Card style={{ gap: theme.space.xs }}>
        {def.references.map((ref, index) => (
          <Txt key={index} variant="small" color="textMuted">
            • {ref}
          </Txt>
        ))}
      </Card>

      <InfoNote
        tone="warning"
        title="Herramienta educativa"
        text="Verifica siempre la indicación, las unidades, la concentración disponible y los protocolos de tu institución. El resultado no sustituye el juicio clínico ni la validación de un profesional."
      />
    </Screen>
  );
}
