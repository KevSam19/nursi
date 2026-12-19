import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import { useFocusReload } from '@/hooks/useFocusReload';
import {
  createNote,
  deleteNote,
  getDb,
  listNotes,
  listSubjects,
  normalizeSearchText,
  updateNote,
  type NoteRow,
  type SubjectSummary,
} from '@/database';
import { AppButton, Card, Chip, EmptyState, ErrorState, Field, InfoNote, LoadingState, Screen, ScreenHeader, Txt } from '@/components/ui';
import { celebrateAchievements } from '@/stores/usePulsi';
import { formatDateTime, truncate } from '@/utils/format';
import { tapFeedback } from '@/utils/haptics';

type NotesData = { notes: NoteRow[]; subjects: SubjectSummary[] };

type Editor = {
  id: string | null;
  title: string;
  body: string;
  tagsText: string;
  pinned: boolean;
  subjectId: string | null;
};

export default function ApuntesScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ noteId?: string }>();
  const noteId = typeof params.noteId === 'string' ? params.noteId : null;
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const openedParam = useRef(false);

  const load = useCallback(async (): Promise<NotesData | null> => {
    const profile = useProfileStore.getState().profile;
    if (!profile) return null;
    const db = await getDb();
    const [notes, subjects] = await Promise.all([listNotes(db, profile.id), listSubjects(db, profile.id)]);
    return { notes, subjects };
  }, []);

  const { data, loading, error, reload } = useAsync(load, [load]);
  const refreshAll = useCallback(() => {
    void reload();
    void useProfileStore.getState().refresh();
  }, [reload]);
  useFocusReload(refreshAll);

  useEffect(() => {
    if (!noteId || !data || openedParam.current) return;
    openedParam.current = true;
    const found = data.notes.find((n) => n.id === noteId);
    if (found) {
      setEditor({ id: found.id, title: found.title, body: found.body, tagsText: found.tags.join(', '), pinned: found.pinned, subjectId: found.subject_id });
    }
  }, [noteId, data]);

  const openNew = () => {
    setFormError(null);
    setEditor({ id: null, title: '', body: '', tagsText: '', pinned: false, subjectId: null });
  };

  const openEdit = (note: NoteRow) => {
    setFormError(null);
    setEditor({ id: note.id, title: note.title, body: note.body, tagsText: note.tags.join(', '), pinned: note.pinned, subjectId: note.subject_id });
  };

  const save = async () => {
    const profile = useProfileStore.getState().profile;
    if (!profile || !editor || saving) return;
    const title = editor.title.trim();
    if (!title) {
      setFormError('El apunte necesita un título.');
      return;
    }
    const tags = editor.tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 8);
    setSaving(true);
    setFormError(null);
    try {
      const db = await getDb();
      if (editor.id) {
        await updateNote(db, profile.id, editor.id, {
          title,
          body: editor.body,
          tags,
          pinned: editor.pinned,
          subjectId: editor.subjectId,
        });
      } else {
        const { newlyEarned } = await createNote(db, profile.id, {
          title,
          body: editor.body,
          tags,
          pinned: editor.pinned,
          subjectId: editor.subjectId,
        });
        celebrateAchievements(newlyEarned);
        void tapFeedback('success');
      }
      setEditor(null);
      await reload();
      await useProfileStore.getState().refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar el apunte.');
    } finally {
      setSaving(false);
    }
  };

  const remove = (note: NoteRow) => {
    Alert.alert('¿Eliminar apunte?', `"${note.title}" se borrará de este dispositivo. Esta acción no se puede deshacer.`, [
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
              await deleteNote(db, profile.id, note.id);
              void tapFeedback('light');
              setEditor(null);
              await reload();
              await useProfileStore.getState().refresh();
            } catch (err) {
              setFormError(err instanceof Error ? err.message : 'No se pudo eliminar el apunte.');
            }
          })();
        },
      },
    ]);
  };

  if (editor) {
    return (
      <Screen
        header={
          <ScreenHeader
            title={editor.id ? 'Editar apunte' : 'Nuevo apunte'}
            subtitle="Solo en este dispositivo"
            onBack={() => {
              if (!saving) setEditor(null);
            }}
          />
        }
      >
        <Field
          label="Título"
          placeholder="Ej. Cuidados en venoclisis"
          value={editor.title}
          onChangeText={(text) => {
            setEditor({ ...editor, title: text });
            if (formError) setFormError(null);
          }}
          maxLength={120}
          error={formError && !editor.title.trim() ? formError : null}
        />
        <Field
          label="Contenido"
          placeholder="Escribe tus notas, dudas, ideas para tu práctica…"
          value={editor.body}
          onChangeText={(text) => setEditor({ ...editor, body: text })}
          multiline
          style={{ minHeight: 200 }}
          maxLength={20000}
          helper="No escribas datos identificables de pacientes reales."
        />
        <Field
          label="Etiquetas (opcional)"
          placeholder="Ej. farmacología, examen, práctica"
          value={editor.tagsText}
          onChangeText={(text) => setEditor({ ...editor, tagsText: text })}
          helper="Sepáralas con comas. Máximo 8."
        />
        <View style={{ gap: 6 }}>
          <Txt variant="label" color="textMuted">
            Materia (opcional)
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Chip label="Sin materia" selected={editor.subjectId === null} onPress={() => setEditor({ ...editor, subjectId: null })} />
            {(data?.subjects ?? []).map((subject) => (
              <Chip
                key={subject.id}
                label={subject.title}
                selected={editor.subjectId === subject.id}
                onPress={() => setEditor({ ...editor, subjectId: editor.subjectId === subject.id ? null : subject.id })}
                tone="primary"
              />
            ))}
          </View>
        </View>
        <Pressable
          onPress={() => {
            void tapFeedback('light');
            setEditor({ ...editor, pinned: !editor.pinned });
          }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: editor.pinned }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, paddingVertical: theme.space.xs }}
        >
          <Ionicons name={editor.pinned ? 'checkbox' : 'square-outline'} size={22} color={editor.pinned ? theme.colors.primary : theme.colors.textMuted} />
          <View style={{ flex: 1 }}>
            <Txt variant="body" weight="semibold">
              Fijar arriba
            </Txt>
            <Txt variant="small" color="textMuted">
              Los apuntes fijados aparecen primero en la lista.
            </Txt>
          </View>
        </Pressable>

        {formError && editor.title.trim() ? <InfoNote tone="danger" text={formError} /> : null}

        <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
          <AppButton label={saving ? 'Guardando…' : 'Guardar apunte'} icon="checkmark-outline" onPress={() => void save()} loading={saving} style={{ flex: 1.4 }} size="lg" />
          <AppButton label="Cancelar" variant="soft" onPress={() => setEditor(null)} disabled={saving} style={{ flex: 1 }} size="lg" />
        </View>
        {editor.id && data ? (
          <AppButton
            label="Eliminar apunte"
            icon="trash-outline"
            variant="danger"
            fullWidth
            onPress={() => {
              const note = data.notes.find((n) => n.id === editor.id);
              if (note) remove(note);
            }}
          />
        ) : null}
      </Screen>
    );
  }

  const q = normalizeSearchText(query);
  const notes = data?.notes ?? [];
  const filtered = q ? notes.filter((n) => normalizeSearchText(`${n.title} ${n.body} ${n.tags.join(' ')} ${n.subject_title ?? ''}`).includes(q)) : notes;

  return (
    <Screen
      header={
        <ScreenHeader
          title="Apuntes"
          subtitle={data ? `${notes.length} ${notes.length === 1 ? 'nota' : 'notas'} propias` : 'Tu cuaderno digital'}
          right={<AppButton label="Nuevo" icon="add-outline" size="sm" onPress={openNew} />}
        />
      }
    >
      {loading && !data ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}

      {data && notes.length > 0 ? (
        <Field icon="search-outline" placeholder="Buscar en mis apuntes…" value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} />
      ) : null}

      {data && notes.length === 0 ? (
        <EmptyState
          icon="create-outline"
          title="Tu primer apunte"
          message="Escribe ideas clave, resúmenes de clase o reflexiones de tus prácticas. Todo queda cifrado en tu teléfono."
          actionLabel="Escribir apunte"
          onAction={openNew}
        />
      ) : null}

      {data && notes.length > 0 && filtered.length === 0 ? (
        <EmptyState icon="search-outline" title="Sin coincidencias" message={`Ningún apunte coincide con "${query.trim()}".`} />
      ) : null}

      {filtered.map((note) => (
        <Card key={note.id} onPress={() => openEdit(note)} style={{ gap: theme.space.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.xs }}>
            {note.pinned ? <Ionicons name="bookmark" size={16} color={theme.colors.gold} /> : null}
            <Txt variant="subheading" weight="bold" style={{ flex: 1 }} numberOfLines={2}>
              {note.title}
            </Txt>
            <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
          </View>
          {note.body.trim() ? (
            <Txt variant="small" color="textMuted" numberOfLines={3}>
              {truncate(note.body.trim(), 180)}
            </Txt>
          ) : (
            <Txt variant="small" color="textMuted" style={{ fontStyle: 'italic' }}>
              Sin contenido
            </Txt>
          )}
          {note.subject_title || note.tags.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {note.subject_title ? <Chip icon="school-outline" label={note.subject_title} tone="primary" /> : null}
              {note.tags.map((tag) => (
                <Chip key={tag} label={`#${tag}`} />
              ))}
            </View>
          ) : null}
          <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
            Actualizado {formatDateTime(note.updated_at)}
          </Txt>
        </Card>
      ))}
    </Screen>
  );
}
