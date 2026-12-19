import React, { useCallback, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import { useFocusReload } from '@/hooks/useFocusReload';
import {
  createTask,
  deleteTask,
  getDb,
  listSubjects,
  listTasks,
  updateTaskStatus,
  type SubjectSummary,
  type TaskRow,
  type TaskStatus,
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
  Txt,
} from '@/components/ui';
import { usePulsiStore } from '@/stores/usePulsi';
import { formatDate } from '@/utils/format';
import { localDateKey, localDateKeyToIso } from '@/utils/dates';
import { tapFeedback } from '@/utils/haptics';
import { ValidationError } from '@/utils/validation';

type TareasData = { tasks: TaskRow[]; subjects: SubjectSummary[] };

const PRIORITY_LABEL: Record<number, string> = { 1: 'Baja', 2: 'Media', 3: 'Alta' };

function dueLabel(dueAt: string | null): string | null {
  if (!dueAt) return null;
  const key = localDateKey(new Date(dueAt));
  const today = localDateKey();
  const base = formatDate(dueAt);
  if (key === today) return `Vence hoy · ${base}`;
  if (key < today) return `Vencida · ${base}`;
  return `Para ${base}`;
}

function isOverdue(task: TaskRow): boolean {
  if (!task.due_at || task.status === 'done') return false;
  return localDateKey(new Date(task.due_at)) < localDateKey();
}

export default function TareasScreen() {
  const theme = useTheme();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<number>(2);
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [dueText, setDueText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (): Promise<TareasData | null> => {
    const profile = useProfileStore.getState().profile;
    if (!profile) return null;
    const db = await getDb();
    const [tasks, subjects] = await Promise.all([listTasks(db, profile.id), listSubjects(db, profile.id)]);
    return { tasks, subjects };
  }, []);

  const { data, loading, error, reload } = useAsync(load, [load]);
  const refreshAll = useCallback(() => {
    void reload();
    void useProfileStore.getState().refresh();
  }, [reload]);
  useFocusReload(refreshAll);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setPriority(2);
    setSubjectId(null);
    setDueText('');
    setFormError(null);
  };

  const save = async () => {
    const profile = useProfileStore.getState().profile;
    if (!profile || saving) return;
    setFormError(null);
    try {
      if (!title.trim()) throw new ValidationError('La tarea necesita un título.');
      let dueAt: string | null = null;
      if (dueText.trim()) {
        dueAt = localDateKeyToIso(dueText.trim());
        if (!dueAt) throw new ValidationError('Escribe la fecha límite con formato AAAA-MM-DD o déjala vacía.');
      }
      setSaving(true);
      const db = await getDb();
      await createTask(db, profile.id, { title, description, dueAt, subjectId, priority });
      void tapFeedback('success');
      resetForm();
      setShowForm(false);
      await reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo crear la tarea.');
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (task: TaskRow, status: TaskStatus) => {
    const profile = useProfileStore.getState().profile;
    if (!profile || busyId) return;
    setBusyId(task.id);
    try {
      const db = await getDb();
      const result = await updateTaskStatus(db, profile.id, task.id, status);
      if (result.xpAwarded > 0) {
        void tapFeedback('success');
        usePulsiStore.getState().celebrate({
          title: '¡Tarea completada!',
          message: `Tachaste "${task.title}" de tu lista. Ganaste ${result.xpAwarded} XP.`,
          mood: 'celebrando',
          xp: result.xpAwarded,
        });
      } else {
        void tapFeedback('light');
      }
      await reload();
      await useProfileStore.getState().refresh();
    } catch (err) {
      usePulsiStore.getState().celebrate({
        title: 'No se pudo actualizar',
        message: err instanceof Error ? err.message : 'Inténtalo de nuevo.',
        mood: 'confundido',
      });
    } finally {
      setBusyId(null);
    }
  };

  const remove = (task: TaskRow) => {
    Alert.alert('¿Eliminar tarea?', `"${task.title}" se borrará de tu lista.`, [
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
              await deleteTask(db, profile.id, task.id);
              await reload();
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

  const renderTask = (task: TaskRow) => {
    const overdue = isOverdue(task);
    const due = dueLabel(task.due_at);
    return (
      <Card key={task.id} style={{ gap: theme.space.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.space.sm }}>
          <Pressable
            onPress={() => void changeStatus(task, task.status === 'done' ? 'pending' : 'done')}
            hitSlop={8}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: task.status === 'done' }}
            accessibilityLabel={task.status === 'done' ? 'Marcar como pendiente' : 'Marcar como completada'}
          >
            <Ionicons
              name={task.status === 'done' ? 'checkmark-circle' : task.status === 'in_progress' ? 'contrast-outline' : 'ellipse-outline'}
              size={26}
              color={task.status === 'done' ? theme.colors.success : task.status === 'in_progress' ? theme.colors.primary : theme.colors.textMuted}
            />
          </Pressable>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="subheading" weight="bold" style={task.status === 'done' ? { textDecorationLine: 'line-through', color: theme.colors.textMuted } : undefined}>
              {task.title}
            </Txt>
            {task.description ? (
              <Txt variant="small" color="textMuted">
                {task.description}
              </Txt>
            ) : null}
          </View>
          <Pressable onPress={() => remove(task)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Eliminar ${task.title}`}>
            <Ionicons name="trash-outline" size={18} color={theme.colors.textMuted} />
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginLeft: 36 }}>
          <Chip
            label={task.status === 'done' ? 'Completada' : task.status === 'in_progress' ? 'En curso' : 'Pendiente'}
            tone={task.status === 'done' ? 'success' : task.status === 'in_progress' ? 'primary' : 'neutral'}
          />
          <Chip label={`Prioridad ${PRIORITY_LABEL[task.priority] ?? 'Media'}`} tone={task.priority === 3 ? 'danger' : task.priority === 1 ? 'neutral' : 'warning'} />
          {due ? <Chip icon="calendar-outline" label={due} tone={overdue ? 'danger' : 'neutral'} /> : null}
          {task.subject_title ? <Chip icon="school-outline" label={task.subject_title} /> : null}
          <Chip icon="sparkles-outline" label={`+${task.xp_reward} XP`} tone="gold" />
        </View>
        {task.status !== 'done' ? (
          <View style={{ flexDirection: 'row', gap: theme.space.xs, marginLeft: 36, flexWrap: 'wrap' }}>
            {task.status === 'pending' ? (
              <AppButton label="Iniciar" icon="play-outline" size="sm" variant="secondary" onPress={() => void changeStatus(task, 'in_progress')} disabled={busyId === task.id} />
            ) : (
              <AppButton label="Pausar" icon="pause-outline" size="sm" variant="soft" onPress={() => void changeStatus(task, 'pending')} disabled={busyId === task.id} />
            )}
            <AppButton label="Completar" icon="checkmark-outline" size="sm" onPress={() => void changeStatus(task, 'done')} disabled={busyId === task.id} />
          </View>
        ) : (
          <View style={{ marginLeft: 36 }}>
            <AppButton label="Reabrir" icon="refresh-outline" size="sm" variant="soft" onPress={() => void changeStatus(task, 'in_progress')} disabled={busyId === task.id} />
          </View>
        )}
      </Card>
    );
  };

  const tasks = data?.tasks ?? [];
  const active = tasks.filter((t) => t.status !== 'done');
  const done = tasks.filter((t) => t.status === 'done');

  return (
    <Screen header={<ScreenHeader title="Tareas" subtitle="Organiza tu estudio y prácticas" />}>
      {loading && !data ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}

      {data ? (
        <>
          {!showForm ? (
            <AppButton
              label="Nueva tarea"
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
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Txt variant="heading" weight="bold" style={{ flex: 1 }}>
                  Nueva tarea
                </Txt>
                <AppButton label="Cerrar" icon="close-outline" variant="soft" size="sm" onPress={() => setShowForm(false)} disabled={saving} />
              </View>
              <Field
                label="Título"
                placeholder="Ej. Repasar farmacología para el examen"
                value={title}
                onChangeText={(text) => {
                  setTitle(text);
                  setFormError(null);
                }}
                maxLength={120}
              />
              <Field label="Descripción (opcional)" placeholder="Detalles, páginas o lo que no quieres olvidar" value={description} onChangeText={setDescription} multiline maxLength={1000} />
              <View style={{ gap: 6 }}>
                <Txt variant="label" color="textMuted">
                  Prioridad
                </Txt>
                <Segmented
                  options={[
                    { label: 'Baja', value: 1 },
                    { label: 'Media', value: 2 },
                    { label: 'Alta', value: 3 },
                  ]}
                  value={priority}
                  onChange={setPriority}
                />
              </View>
              <Field
                label="Fecha límite (opcional)"
                placeholder="AAAA-MM-DD"
                value={dueText}
                onChangeText={(text) => {
                  setDueText(text);
                  setFormError(null);
                }}
                maxLength={10}
                icon="calendar-outline"
                helper={`Hoy: ${localDateKey()}. Déjala vacía si no tiene fecha.`}
              />
              <View style={{ gap: 6 }}>
                <Txt variant="label" color="textMuted">
                  Materia relacionada (opcional)
                </Txt>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {data.subjects.map((subject) => (
                    <Chip key={subject.id} label={subject.title} selected={subjectId === subject.id} onPress={() => setSubjectId(subjectId === subject.id ? null : subject.id)} />
                  ))}
                </View>
              </View>
              {formError ? <InfoNote tone="danger" text={formError} /> : null}
              <AppButton label={saving ? 'Guardando…' : 'Crear tarea'} icon="checkmark-outline" size="lg" fullWidth onPress={() => void save()} loading={saving} />
            </Card>
          )}

          {tasks.length === 0 ? (
            <EmptyState
              icon="checkbox-outline"
              title="Tu lista está vacía"
              message="Anota pendientes de estudio o práctica. Al completar una tarea ganas 10 XP."
              actionLabel="Crear primera tarea"
              onAction={() => setShowForm(true)}
            />
          ) : (
            <>
              <SectionTitle title="Por hacer" subtitle={`${active.length} ${active.length === 1 ? 'tarea activa' : 'tareas activas'}`} />
              {active.length === 0 ? (
                <Card tone="alt">
                  <Txt variant="small" color="textMuted">
                    ¡Todo al día! No tienes tareas pendientes.
                  </Txt>
                </Card>
              ) : (
                active.map(renderTask)
              )}
              {done.length > 0 ? (
                <>
                  <SectionTitle title="Completadas" subtitle={`${done.length} ${done.length === 1 ? 'tarea' : 'tareas'}`} />
                  {done.map(renderTask)}
                </>
              ) : null}
            </>
          )}
        </>
      ) : null}
    </Screen>
  );
}
