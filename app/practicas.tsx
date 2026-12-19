import React, { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import { useFocusReload } from '@/hooks/useFocusReload';
import {
  createPracticeLog,
  deletePracticeLog,
  getDb,
  getPracticeSummary,
  listPracticeLogs,
  listProcedures,
  listSubjects,
  type PracticeLogRow,
  type ProcedureSummary,
  type SubjectSummary,
} from '@/database';
import {
  AppButton,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Field,
  InfoNote,
  LoadingState,
  Screen,
  ScreenHeader,
  SectionTitle,
  Segmented,
  StatTile,
  Txt,
} from '@/components/ui';
import { celebrateAchievements, usePulsiStore } from '@/stores/usePulsi';
import { formatDate, formatNumber } from '@/utils/format';
import { localDateKey } from '@/utils/dates';
import { tapFeedback } from '@/utils/haptics';
import { ValidationError, parseNumber } from '@/utils/validation';

type PracticasData = {
  logs: PracticeLogRow[];
  summary: Awaited<ReturnType<typeof getPracticeSummary>>;
  procedures: ProcedureSummary[];
  subjects: SubjectSummary[];
};

function dateKeyToIso(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) throw new ValidationError('Escribe la fecha con formato AAAA-MM-DD.');
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 12, 0, 0);
  if (Number.isNaN(date.getTime()) || date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    throw new ValidationError('La fecha no es válida.');
  }
  return date.toISOString();
}

export default function PracticasScreen() {
  const theme = useTheme();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<'practice' | 'procedure'>('practice');
  const [procedureId, setProcedureId] = useState<string | null>(null);
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [dateText, setDateText] = useState(localDateKey());
  const [hours, setHours] = useState('');
  const [setting, setSetting] = useState('');
  const [reflection, setReflection] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (): Promise<PracticasData | null> => {
    const profile = useProfileStore.getState().profile;
    if (!profile) return null;
    const db = await getDb();
    const [logs, summary, procedures, subjects] = await Promise.all([
      listPracticeLogs(db, profile.id),
      getPracticeSummary(db, profile.id),
      listProcedures(db),
      listSubjects(db, profile.id),
    ]);
    return { logs, summary, procedures, subjects };
  }, []);

  const { data, loading, error, reload } = useAsync(load, [load]);
  const refreshAll = useCallback(() => {
    void reload();
    void useProfileStore.getState().refresh();
  }, [reload]);
  useFocusReload(refreshAll);

  const resetForm = () => {
    setTitle('');
    setKind('practice');
    setProcedureId(null);
    setSubjectId(null);
    setDateText(localDateKey());
    setHours('');
    setSetting('');
    setReflection('');
    setFormError(null);
  };

  const save = async () => {
    const profile = useProfileStore.getState().profile;
    if (!profile || saving) return;
    setFormError(null);
    try {
      if (!title.trim()) throw new ValidationError('Escribe un título para el registro.');
      const performedAt = dateKeyToIso(dateText);
      if (localDateKey(new Date(performedAt)) > localDateKey()) throw new ValidationError('La fecha no puede ser futura.');
      const hoursValue = parseNumber(hours, 'Horas');
      if (hoursValue <= 0 || hoursValue > 24) throw new ValidationError('Las horas deben ser mayores a 0 y hasta 24.');
      setSaving(true);
      const db = await getDb();
      const { newlyEarned } = await createPracticeLog(db, profile.id, {
        title,
        kind,
        procedureId: kind === 'procedure' ? procedureId : null,
        subjectId,
        performedAt,
        hours: hoursValue,
        setting,
        reflection,
      });
      void tapFeedback('success');
      celebrateAchievements(newlyEarned);
      usePulsiStore.getState().celebrate({
        title: 'Registro guardado',
        message: `Sumaste 20 XP por documentar tu práctica de "${title.trim()}". Reflejar lo vivido fortalece tu criterio.`,
        mood: 'feliz',
        xp: 20,
      });
      resetForm();
      setShowForm(false);
      await reload();
      await useProfileStore.getState().refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar el registro.');
    } finally {
      setSaving(false);
    }
  };

  const remove = (log: PracticeLogRow) => {
    Alert.alert('¿Eliminar registro?', `"${log.title}" se borrará de tus prácticas. Esta acción no se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            const profile = useProfileStore.getState().profile;
            if (!profile) return;
            try {
              const db = await getDb();
              await deletePracticeLog(db, profile.id, log.id);
              void tapFeedback('light');
              await reload();
              await useProfileStore.getState().refresh();
            } catch (err) {
              usePulsiStore.getState().celebrate({
                title: 'No se pudo eliminar',
                message: err instanceof Error ? err.message : 'Inténtalo de nuevo.',
                mood: 'confundido',
              });
            }
          })();
        },
      },
    ]);
  };

  const summary = data?.summary;

  return (
    <Screen header={<ScreenHeader title="Prácticas y procedimientos" subtitle="Registro de horas y reflexiones" />}>
      {loading && !data ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}

      {data && summary ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
            <StatTile icon="time-outline" label="Horas acumuladas" value={formatNumber(summary.totalHours, 1)} hint={`${formatNumber(summary.last30Hours, 1)} h en 30 días`} />
            <StatTile icon="clipboard-outline" label="Registros" value={`${summary.totalLogs}`} hint={`${summary.procedures} de procedimientos`} tone="success" />
          </View>

          <InfoNote tone="info" text="Registra prácticas simuladas, campos clínicos o procedimientos realizados. Escribe solo lo necesario: sin nombres ni datos que identifiquen a pacientes reales." />

          {!showForm ? (
            <AppButton
              label="Registrar práctica"
              icon="add-outline"
              size="lg"
              fullWidth
              onPress={() => {
                setShowForm(true);
                setFormError(null);
              }}
            />
          ) : (
            <Card style={{ gap: theme.space.md }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.xs }}>
                <Txt variant="heading" weight="bold" style={{ flex: 1 }}>
                  Nuevo registro
                </Txt>
                <AppButton label="Cerrar" icon="close-outline" variant="soft" size="sm" onPress={() => setShowForm(false)} disabled={saving} />
              </View>
              <Field
                label="Título"
                placeholder="Ej. Canalización periférica en simulación"
                value={title}
                onChangeText={(text) => {
                  setTitle(text);
                  setFormError(null);
                }}
                maxLength={120}
              />
              <View style={{ gap: 6 }}>
                <Txt variant="label" color="textMuted">
                  Tipo de registro
                </Txt>
                <Segmented
                  options={[
                    { label: 'Práctica general', value: 'practice' as const },
                    { label: 'Procedimiento', value: 'procedure' as const },
                  ]}
                  value={kind}
                  onChange={(value) => {
                    setKind(value);
                    if (value === 'practice') setProcedureId(null);
                  }}
                />
              </View>
              {kind === 'procedure' ? (
                <View style={{ gap: 6 }}>
                  <Txt variant="label" color="textMuted">
                    Procedimiento (opcional)
                  </Txt>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {data.procedures.map((proc) => (
                      <Chip
                        key={proc.id}
                        label={proc.name}
                        selected={procedureId === proc.id}
                        onPress={() => setProcedureId(procedureId === proc.id ? null : proc.id)}
                      />
                    ))}
                  </View>
                </View>
              ) : null}
              <View style={{ gap: 6 }}>
                <Txt variant="label" color="textMuted">
                  Materia relacionada (opcional)
                </Txt>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {data.subjects.map((subject) => (
                    <Chip
                      key={subject.id}
                      label={subject.title}
                      selected={subjectId === subject.id}
                      onPress={() => setSubjectId(subjectId === subject.id ? null : subject.id)}
                    />
                  ))}
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Fecha"
                    placeholder="AAAA-MM-DD"
                    value={dateText}
                    onChangeText={(text) => {
                      setDateText(text);
                      setFormError(null);
                    }}
                    maxLength={10}
                    helper={`Hoy: ${localDateKey()}`}
                  />
                </View>
                <View style={{ width: 110 }}>
                  <Field
                    label="Horas"
                    placeholder="2"
                    value={hours}
                    onChangeText={(text) => {
                      setHours(text);
                      setFormError(null);
                    }}
                    keyboardType="decimal-pad"
                    maxLength={5}
                  />
                </View>
              </View>
              <Field label="Escenario o servicio (opcional)" placeholder="Ej. Laboratorio de simulación, urgencias" value={setting} onChangeText={setSetting} maxLength={120} />
              <Field
                label="Reflexión (opcional)"
                placeholder="¿Qué hiciste bien? ¿Qué mejorarías? ¿Qué aprendiste?"
                value={reflection}
                onChangeText={setReflection}
                multiline
                maxLength={2000}
              />
              {formError ? <InfoNote tone="danger" text={formError} /> : null}
              <AppButton label={saving ? 'Guardando…' : 'Guardar registro'} icon="checkmark-outline" size="lg" fullWidth onPress={() => void save()} loading={saving} />
            </Card>
          )}

          <SectionTitle title="Historial de prácticas" subtitle={data.logs.length > 0 ? `${data.logs.length} ${data.logs.length === 1 ? 'registro' : 'registros'}` : undefined} />

          {data.logs.length === 0 ? (
            <EmptyState
              icon="medkit-outline"
              title="Sin prácticas registradas"
              message="Cada práctica o procedimiento que documentes suma horas y te ayuda a ver tu crecimiento."
              actionLabel="Registrar la primera"
              onAction={() => setShowForm(true)}
            />
          ) : (
            data.logs.map((log) => (
              <Card key={log.id} style={{ gap: theme.space.xs }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.space.sm }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Txt variant="subheading" weight="bold">
                      {log.title}
                    </Txt>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      <Chip icon={log.kind === 'procedure' ? 'hand-left-outline' : 'medkit-outline'} label={log.kind === 'procedure' ? 'Procedimiento' : 'Práctica'} tone={log.kind === 'procedure' ? 'success' : 'primary'} />
                      <Chip icon="calendar-outline" label={formatDate(log.performed_at)} />
                      <Chip icon="time-outline" label={`${formatNumber(log.hours, 2)} h`} tone="gold" />
                    </View>
                  </View>
                  <AppButton
                    label=""
                    icon="trash-outline"
                    variant="soft"
                    size="sm"
                    accessibilityLabel={`Eliminar ${log.title}`}
                    onPress={() => remove(log)}
                  />
                </View>
                {log.procedure_name || log.subject_title ? (
                  <Txt variant="small" color="textMuted">
                    {[log.procedure_name, log.subject_title, log.setting].filter(Boolean).join(' · ')}
                  </Txt>
                ) : log.setting ? (
                  <Txt variant="small" color="textMuted">
                    {log.setting}
                  </Txt>
                ) : null}
                {log.reflection ? (
                  <View style={{ backgroundColor: theme.colors.surfaceAlt, borderRadius: theme.radius.sm, padding: theme.space.sm }}>
                    <Txt variant="caption" color="textMuted">
                      Reflexión
                    </Txt>
                    <Txt variant="small" color="text" style={{ marginTop: 2 }}>
                      {log.reflection}
                    </Txt>
                  </View>
                ) : null}
              </Card>
            ))
          )}
        </>
      ) : null}
    </Screen>
  );
}
