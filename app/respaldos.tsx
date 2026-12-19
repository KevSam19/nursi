import React, { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import { useFocusReload } from '@/hooks/useFocusReload';
import { getDb } from '@/database';
import {
  exportPersonalBackup,
  listBackupHistory,
  listLocalBackupFiles,
  LOCAL_BACKUP_KEEP,
  restorePersonalBackup,
  runBackup,
  verifyLocalBackups,
  type BackupHistoryRow,
  type BackupKind,
  type BackupVerification,
  type ExportResult,
  type LocalBackupResult,
  type RestoreResult,
} from '@/backup/engine';
import {
  AppButton,
  Card,
  Chip,
  ErrorState,
  Field,
  InfoNote,
  LoadingState,
  Screen,
  ScreenHeader,
  SectionTitle,
  Txt,
} from '@/components/ui';
import { formatDateTime, formatNumber } from '@/utils/format';
import { tapFeedback } from '@/utils/haptics';

type BackupData = {
  history: BackupHistoryRow[];
  verifications: BackupVerification[];
  files: string[];
};

type Work = 'local' | 'export' | 'restore' | null;

const KIND_LABEL: Record<BackupKind, string> = {
  auto: 'Respaldo local',
  pre_migration: 'Respaldo previo a migración',
  export: 'Exportación cifrada',
  restore: 'Restauración',
  restore_pre: 'Respaldo previo a restauración',
};

function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${formatNumber(bytes / 1024, 1)} KB`;
  return `${formatNumber(bytes / (1024 * 1024), 2)} MB`;
}

export default function RespaldosScreen() {
  const theme = useTheme();
  const [work, setWork] = useState<Work>(null);
  const [localResult, setLocalResult] = useState<LocalBackupResult | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const [restorePassword, setRestorePassword] = useState('');
  const [picked, setPicked] = useState<{ uri: string; name: string; size: number | null } | null>(null);
  const [restoreResult, setRestoreResult] = useState<RestoreResult | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const load = useCallback(async (): Promise<BackupData> => {
    const db = await getDb();
    const [history, verifications, files] = await Promise.all([listBackupHistory(db, 30), verifyLocalBackups(), listLocalBackupFiles()]);
    return { history, verifications, files };
  }, []);

  const { data, loading, error, reload } = useAsync(load, [load]);
  const refreshAll = useCallback(() => {
    void reload();
    void useProfileStore.getState().refresh();
  }, [reload]);
  useFocusReload(refreshAll);

  const createLocal = async () => {
    if (work) return;
    setWork('local');
    setLocalError(null);
    setLocalResult(null);
    try {
      const db = await getDb();
      const result = await runBackup(db, 'auto');
      setLocalResult(result);
      void tapFeedback('success');
      await reload();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'No se pudo crear el respaldo local.');
      void tapFeedback('warning');
      await reload();
    } finally {
      setWork(null);
    }
  };

  const doExport = async () => {
    if (work) return;
    setExportError(null);
    setExportResult(null);
    if (password.length < 8) {
      setExportError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setExportError('Las contraseñas no coinciden.');
      return;
    }
    setWork('export');
    try {
      const db = await getDb();
      const result = await exportPersonalBackup(db, password);
      setExportResult(result);
      setPassword('');
      setConfirmPassword('');
      void tapFeedback('success');
      await reload();
      try {
        const available = await Sharing.isAvailableAsync();
        if (available) {
          await Sharing.shareAsync(result.path, {
            mimeType: 'application/octet-stream',
            dialogTitle: 'Compartir respaldo NURSI',
            UTI: 'public.data',
          });
        }
      } catch {
        // Si el usuario cierra el diálogo de compartir, el archivo ya quedó exportado.
      }
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'No se pudo exportar el respaldo.');
      void tapFeedback('warning');
    } finally {
      setWork(null);
    }
  };

  const pickFile = async () => {
    setRestoreError(null);
    setRestoreResult(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset) return;
      setPicked({ uri: asset.uri, name: asset.name, size: typeof asset.size === 'number' ? asset.size : null });
      void tapFeedback('light');
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : 'No se pudo abrir el selector de archivos.');
    }
  };

  const confirmRestore = () => {
    if (!picked || work) return;
    if (!restorePassword) {
      setRestoreError('Escribe la contraseña del respaldo.');
      return;
    }
    setRestoreError(null);
    Alert.alert(
      '¿Restaurar este respaldo?',
      'Se reemplazarán los datos personales actuales (perfil, apuntes, prácticas, tareas, cálculos guardados, favoritos, logros y avance) por los del archivo. El contenido educativo no se toca. Antes se creará un respaldo local automático; si el archivo o la contraseña no son válidos, no se modificará nada.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Restaurar',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setWork('restore');
              setRestoreResult(null);
              setRestoreError(null);
              try {
                const base64 = await FileSystem.readAsStringAsync(picked.uri, { encoding: FileSystem.EncodingType.Base64 });
                const db = await getDb();
                const result = await restorePersonalBackup(db, restorePassword, base64);
                setRestoreResult(result);
                setRestorePassword('');
                setPicked(null);
                void tapFeedback('success');
                await useProfileStore.getState().hydrate();
                await reload();
              } catch (err) {
                setRestoreError(err instanceof Error ? err.message : 'No se pudo restaurar el respaldo.');
                void tapFeedback('warning');
                await reload();
              } finally {
                setWork(null);
              }
            })();
          },
        },
      ],
    );
  };

  return (
    <Screen header={<ScreenHeader title="Respaldos" subtitle="Protege y transfiere tus datos" />}>
      <InfoNote
        tone="warning"
        title="Un respaldo en el mismo teléfono no basta"
        text="Si pierdes el dispositivo, lo roban o desinstalas la app, los respaldos locales se van con él. Exporta un archivo .nursibak cifrado con contraseña y guárdalo en un lugar seguro y separado del teléfono."
      />

      {loading && !data ? <LoadingState label="Revisando respaldos…" /> : null}
      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}

      {data ? (
        <>
          <SectionTitle title="Respaldo local verificado" subtitle={`Copia de la base cifrada · se conservan los últimos ${LOCAL_BACKUP_KEEP}`} />
          <Card style={{ gap: theme.space.sm }}>
            <Txt variant="small" color="textMuted">
              Se hace una copia consistente de la base SQLCipher, se abre con la clave del dispositivo y se verifica con integrity_check antes de guardarla. Sirve ante errores de la app o migraciones; si el respaldo falla, la app no migra datos.
            </Txt>
            <AppButton
              label={work === 'local' ? 'Creando respaldo…' : 'Crear respaldo local ahora'}
              icon="shield-checkmark-outline"
              onPress={() => void createLocal()}
              loading={work === 'local'}
              disabled={work !== null}
              fullWidth
            />
            {localResult ? (
              <InfoNote tone={localResult.ok ? 'success' : 'danger'} title={localResult.ok ? 'Respaldo creado' : 'No se pudo crear'} text={`${localResult.message}${localResult.fileLabel ? ` Archivo: ${localResult.fileLabel}` : ''}`} />
            ) : null}
            {localError ? <InfoNote tone="danger" title="Respaldo local" text={localError} /> : null}

            <View style={{ gap: theme.space.xs }}>
              <Txt variant="label" color="textMuted">
                Respaldos locales disponibles ({data.files.length})
              </Txt>
              {data.verifications.length === 0 ? (
                <Txt variant="small" color="textMuted">
                  Aún no hay respaldos locales. Crea el primero con el botón de arriba.
                </Txt>
              ) : (
                data.verifications.map((v) => (
                  <View key={v.fileLabel} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.xs }}>
                    <Ionicons
                      name={v.ok ? 'checkmark-circle' : 'close-circle'}
                      size={18}
                      color={v.ok ? theme.colors.success : theme.colors.danger}
                    />
                    <View style={{ flex: 1 }}>
                      <Txt variant="small" weight="semibold" numberOfLines={1}>
                        {v.fileLabel}
                      </Txt>
                      <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
                        integrity_check: {v.detail}
                      </Txt>
                    </View>
                  </View>
                ))
              )}
            </View>
          </Card>

          <SectionTitle title="Exportar respaldo portátil" subtitle="Archivo .nursibak cifrado con tu contraseña" />
          <Card style={{ gap: theme.space.sm }}>
            <Txt variant="small" color="textMuted">
              Los datos personales se empaquetan en un contenedor cifrado con XChaCha20-Poly1305 y derivación de clave PBKDF2-SHA256 (210 000 iteraciones). Solo incluye tablas personales (perfil, apuntes, prácticas, tareas, cálculos, favoritos, logros y avance); el contenido educativo se reinstala con la app.
            </Txt>
            <Field
              label="Contraseña del respaldo"
              placeholder="Mínimo 8 caracteres"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                setExportError(null);
              }}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              helper="No se guarda en ningún lado. Si la olvidas, no podrás abrir el archivo."
            />
            <Field
              label="Confirmar contraseña"
              placeholder="Escríbela de nuevo"
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                setExportError(null);
              }}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />
            {exportError ? <InfoNote tone="danger" text={exportError} /> : null}
            <AppButton
              label={work === 'export' ? 'Cifrando y exportando…' : 'Exportar y compartir'}
              icon="share-outline"
              onPress={() => void doExport()}
              loading={work === 'export'}
              disabled={work !== null}
              fullWidth
            />
            {exportResult ? (
              <InfoNote
                tone="success"
                title="Respaldo exportado"
                text={`Archivo: ${exportResult.fileLabel}\nTamaño: ${formatBytes(exportResult.sizeBytes)}\nHuella SHA-256: ${exportResult.checksum.slice(0, 16)}…\nSe abrió el menú para compartirlo o guardarlo fuera del teléfono.`}
              />
            ) : null}
          </Card>

          <SectionTitle title="Restaurar desde archivo" subtitle="Sustituye tus datos personales por los del respaldo" />
          <Card style={{ gap: theme.space.sm }}>
            <Txt variant="small" color="textMuted">
              Elige un archivo .nursibak exportado por NURSI. Primero se descifra y valida (si la contraseña es incorrecta o el archivo está dañado, no se toca nada); luego se crea un respaldo local previo y se reemplazan solo tus tablas personales. El contenido educativo y las referencias permanecen.
            </Txt>
            <AppButton
              label={picked ? 'Cambiar archivo' : 'Elegir archivo .nursibak'}
              icon="document-attach-outline"
              variant="secondary"
              onPress={() => void pickFile()}
              disabled={work !== null}
              fullWidth
            />
            {picked ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                <Chip icon="document-outline" label={picked.name} tone="primary" />
                {picked.size !== null ? <Chip label={formatBytes(picked.size)} /> : null}
              </View>
            ) : null}
            <Field
              label="Contraseña del respaldo"
              placeholder="La contraseña con la que lo exportaste"
              value={restorePassword}
              onChangeText={(text) => {
                setRestorePassword(text);
                setRestoreError(null);
              }}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              editable={!work}
            />
            {restoreError ? <InfoNote tone="danger" title="No se pudo restaurar" text={restoreError} /> : null}
            {restoreResult ? (
              <InfoNote
                tone="success"
                title="Restauración completada"
                text={`Se restauraron ${restoreResult.restoredRows} filas en ${restoreResult.restoredTables} tablas. El respaldo previo se guardó como ${restoreResult.preBackupLabel}. Tu perfil y preferencias ahora son los del respaldo.`}
              />
            ) : null}
            <AppButton
              label={work === 'restore' ? 'Restaurando…' : 'Restaurar respaldo'}
              icon="refresh-circle-outline"
              variant="danger"
              onPress={confirmRestore}
              loading={work === 'restore'}
              disabled={work !== null || !picked}
              fullWidth
            />
          </Card>

          <SectionTitle title="Historial de respaldos" subtitle="Últimos 30 eventos" />
          {data.history.length === 0 ? (
            <Card tone="alt">
              <Txt variant="small" color="textMuted">
                Sin movimientos todavía. Cuando crees, exportes o restaures un respaldo verás el registro aquí.
              </Txt>
            </Card>
          ) : (
            data.history.map((row) => (
              <Card key={row.id} style={{ gap: 6 }} padding="sm">
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.xs, flexWrap: 'wrap' }}>
                  <Txt variant="small" weight="bold" style={{ flex: 1 }}>
                    {KIND_LABEL[row.kind] ?? row.kind}
                  </Txt>
                  <Chip label={row.status === 'ok' ? 'Correcto' : 'Falló'} tone={row.status === 'ok' ? 'success' : 'danger'} />
                </View>
                <Txt variant="small" color="textMuted">
                  {row.message ?? '—'}
                </Txt>
                <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
                  {formatDateTime(row.created_at)}
                  {row.file_label ? ` · ${row.file_label}` : ''}
                  {row.size_bytes ? ` · ${formatBytes(row.size_bytes)}` : ''}
                </Txt>
              </Card>
            ))
          )}
        </>
      ) : null}
    </Screen>
  );
}
