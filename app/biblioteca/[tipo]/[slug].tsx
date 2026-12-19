import React, { useCallback } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import { useFocusReload } from '@/hooks/useFocusReload';
import {
  getDb,
  getDiseaseDetail,
  getMedicationDetail,
  getProcedureDetail,
  getScaleDetail,
  isFavorite,
  toggleFavorite,
  type DiseaseDetail,
  type FavoriteEntityType,
  type MedicationDetail,
  type ProcedureDetail,
  type ReferenceRow,
  type ScaleDetail,
} from '@/database';
import {
  AppButton,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  InfoNote,
  LoadingState,
  Screen,
  ScreenHeader,
  Txt,
  type IoniconName,
} from '@/components/ui';
import { celebrateAchievements } from '@/stores/usePulsi';
import { relativeDay } from '@/utils/format';

type Tipo = 'medicamento' | 'enfermedad' | 'procedimiento' | 'escala';

type DetailData =
  | { kind: 'medication'; data: MedicationDetail; favorite: boolean }
  | { kind: 'disease'; data: DiseaseDetail; favorite: boolean }
  | { kind: 'procedure'; data: ProcedureDetail; favorite: boolean }
  | { kind: 'scale'; data: ScaleDetail; favorite: boolean };

const TIPO_LABEL: Record<Tipo, string> = {
  medicamento: 'Medicamento',
  enfermedad: 'Enfermedad',
  procedimiento: 'Procedimiento',
  escala: 'Escala clínica',
};

function isTipo(value: string): value is Tipo {
  return value === 'medicamento' || value === 'enfermedad' || value === 'procedimiento' || value === 'escala';
}

function Block({ title, text, icon }: { title: string; text: string; icon?: IoniconName }) {
  const theme = useTheme();
  return (
    <Card style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {icon ? <Ionicons name={icon} size={16} color={theme.colors.primary} /> : null}
        <Txt variant="subheading" weight="bold">
          {title}
        </Txt>
      </View>
      <Txt variant="body" color="text" style={{ lineHeight: Math.round(theme.size.body * theme.textScale * 1.5) }}>
        {text}
      </Txt>
    </Card>
  );
}

function Bullets({ title, items, icon, tone = 'primary' }: { title: string; items: string[]; icon?: IoniconName; tone?: 'primary' | 'warning' | 'success' | 'danger' }) {
  const theme = useTheme();
  if (items.length === 0) return null;
  const color = tone === 'warning' ? theme.colors.warning : tone === 'success' ? theme.colors.success : tone === 'danger' ? theme.colors.danger : theme.colors.primary;
  return (
    <Card style={{ gap: theme.space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {icon ? <Ionicons name={icon} size={16} color={color} /> : null}
        <Txt variant="subheading" weight="bold">
          {title}
        </Txt>
      </View>
      {items.map((item, index) => (
        <View key={index} style={{ flexDirection: 'row', gap: theme.space.xs, alignItems: 'flex-start' }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color, marginTop: Math.round(theme.size.body * theme.textScale * 0.6) }} />
          <Txt variant="body" color="text" style={{ flex: 1 }}>
            {item}
          </Txt>
        </View>
      ))}
    </Card>
  );
}

function Numbered({ title, items, icon }: { title: string; items: string[]; icon?: IoniconName }) {
  const theme = useTheme();
  if (items.length === 0) return null;
  return (
    <Card style={{ gap: theme.space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {icon ? <Ionicons name={icon} size={16} color={theme.colors.primary} /> : null}
        <Txt variant="subheading" weight="bold">
          {title}
        </Txt>
      </View>
      {items.map((item, index) => (
        <View key={index} style={{ flexDirection: 'row', gap: theme.space.xs, alignItems: 'flex-start' }}>
          <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
            <Txt variant="caption" weight="bold" color="primary">
              {index + 1}
            </Txt>
          </View>
          <Txt variant="body" color="text" style={{ flex: 1 }}>
            {item}
          </Txt>
        </View>
      ))}
    </Card>
  );
}

function References({ references, reviewedAt }: { references: ReferenceRow[]; reviewedAt: string | null }) {
  const theme = useTheme();
  return (
    <Card style={{ gap: theme.space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name="library-outline" size={16} color={theme.colors.primary} />
        <Txt variant="subheading" weight="bold">
          Referencias
        </Txt>
      </View>
      {references.map((ref) => (
        <View key={ref.id} style={{ gap: 2 }}>
          <Txt variant="small" color="text">
            • {ref.citation}
          </Txt>
          <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2, marginLeft: 10 }}>
            {ref.source}
            {ref.year ? ` · ${ref.year}` : ''}
          </Txt>
        </View>
      ))}
      {reviewedAt ? (
        <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2, marginTop: 4 }}>
          Revisión de contenido: {relativeDay(reviewedAt)} ({reviewedAt})
        </Txt>
      ) : null}
    </Card>
  );
}

const CONTRA_LABEL: Record<string, { label: string; tone: 'danger' | 'warning' | 'neutral' }> = {
  absolute: { label: 'Contraindicación absoluta', tone: 'danger' },
  relative: { label: 'Contraindicación relativa', tone: 'warning' },
  precaution: { label: 'Precaución', tone: 'neutral' },
};

const BAND_TONE: Record<string, 'success' | 'warning' | 'danger' | 'neutral'> = {
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  neutral: 'neutral',
};

export default function BibliotecaDetalleScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tipo: string; slug: string }>();
  const tipo = typeof params.tipo === 'string' && isTipo(params.tipo) ? params.tipo : null;
  const slug = typeof params.slug === 'string' ? params.slug : '';

  const load = useCallback(async (): Promise<DetailData | null> => {
    const profile = useProfileStore.getState().profile;
    if (!profile || !tipo || !slug) return null;
    const db = await getDb();
    if (tipo === 'medicamento') {
      const data = await getMedicationDetail(db, slug);
      if (!data) return null;
      return { kind: 'medication', data, favorite: await isFavorite(db, profile.id, 'medication', data.id) };
    }
    if (tipo === 'enfermedad') {
      const data = await getDiseaseDetail(db, slug);
      if (!data) return null;
      return { kind: 'disease', data, favorite: await isFavorite(db, profile.id, 'disease', data.id) };
    }
    if (tipo === 'procedimiento') {
      const data = await getProcedureDetail(db, slug);
      if (!data) return null;
      return { kind: 'procedure', data, favorite: await isFavorite(db, profile.id, 'procedure', data.id) };
    }
    const data = await getScaleDetail(db, slug);
    if (!data) return null;
    return { kind: 'scale', data, favorite: await isFavorite(db, profile.id, 'scale', data.id) };
  }, [tipo, slug]);

  const { data, loading, error, reload, setData } = useAsync(load, [load]);
  useFocusReload(reload);

  const entityType: FavoriteEntityType | null = data
    ? data.kind === 'medication'
      ? 'medication'
      : data.kind === 'disease'
        ? 'disease'
        : data.kind === 'procedure'
          ? 'procedure'
          : 'scale'
    : null;

  const toggleFav = async () => {
    const profile = useProfileStore.getState().profile;
    if (!profile || !data || !entityType) return;
    const db = await getDb();
    const result = await toggleFavorite(db, profile.id, entityType, data.data.id);
    setData((prev) => (prev ? { ...prev, favorite: result.isFavorite } : prev));
    celebrateAchievements(result.newlyEarned);
    void useProfileStore.getState().refresh();
  };

  const headerTitle = tipo ? TIPO_LABEL[tipo] : 'Biblioteca';
  const headerSubtitle = data ? ('generic_name' in data.data ? data.data.generic_name : data.data.name) : undefined;

  return (
    <Screen
      header={
        <ScreenHeader
          title={headerTitle}
          subtitle={headerSubtitle}
          right={
            data ? (
              <AppButton
                label={data.favorite ? 'Guardada' : 'Guardar'}
                icon={data.favorite ? 'heart' : 'heart-outline'}
                variant="soft"
                size="sm"
                onPress={() => void toggleFav()}
              />
            ) : undefined
          }
        />
      }
    >
      {loading && !data ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}
      {!loading && !error && !data ? (
        <EmptyState
          icon="library-outline"
          title="Ficha no encontrada"
          message="El contenido pudo actualizarse. Regresa a la biblioteca para ver las fichas disponibles."
          actionLabel="Ir a Biblioteca"
          onAction={() => router.replace('/(tabs)/biblioteca')}
        />
      ) : null}

      {data?.kind === 'medication' ? (
        <MedicationView data={data.data} />
      ) : null}
      {data?.kind === 'disease' ? <DiseaseView data={data.data} /> : null}
      {data?.kind === 'procedure' ? <ProcedureView data={data.data} /> : null}
      {data?.kind === 'scale' ? (
        <ScaleView data={data.data} onOpenCalculator={(calcSlug) => router.push({ pathname: '/calculadora/[slug]', params: { slug: calcSlug } })} />
      ) : null}

      {data ? (
        <InfoNote
          tone="warning"
          title="Contenido educativo"
          text="Esta ficha apoya el aprendizaje y no sustituye los protocolos de tu institución, las guías vigentes ni el juicio clínico. Verifica siempre dosis y decisiones con fuentes actualizadas."
        />
      ) : null}
    </Screen>
  );
}

function MedicationView({ data }: { data: MedicationDetail }) {
  const theme = useTheme();
  return (
    <>
      <Card style={{ gap: theme.space.sm }}>
        <Txt variant="title">{data.generic_name}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Chip icon="medkit-outline" label={data.pharmacological_group} tone="primary" />
          {data.routes.map((route) => (
            <Chip key={route} icon="git-branch-outline" label={route} />
          ))}
        </View>
        {data.brand_names.length > 0 ? (
          <Txt variant="small" color="textMuted">
            Nombres comerciales de referencia: {data.brand_names.join(', ')}
          </Txt>
        ) : null}
        {data.presentations.length > 0 ? (
          <View style={{ gap: 4 }}>
            <Txt variant="label" color="textMuted">
              Presentaciones
            </Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {data.presentations.map((p) => (
                <Chip key={p} label={p} />
              ))}
            </View>
          </View>
        ) : null}
      </Card>

      {data.adult_dose ? (
        <InfoNote
          tone="warning"
          title="Dosis adulto de referencia"
          text={`${data.adult_dose}\n\nEs información educativa: confirma indicación, peso, función renal y hepática, interacciones y el protocolo de tu institución antes de administrar.`}
        />
      ) : null}

      <Block title="Indicaciones" text={data.indications} icon="checkmark-done-outline" />
      <Block title="Mecanismo de acción" text={data.mechanism} icon="git-network-outline" />
      <Block title="Reacciones adversas" text={data.adverse_reactions} icon="warning-outline" />
      <Block title="Precauciones" text={data.precautions} icon="shield-outline" />
      <Block title="Interacciones" text={data.interactions} icon="swap-horizontal-outline" />
      <Block title="Cuidados de enfermería" text={data.nursing_care} icon="heart-outline" />

      {data.contraindications.length > 0 ? (
        <Card style={{ gap: theme.space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="close-circle-outline" size={17} color={theme.colors.danger} />
            <Txt variant="subheading" weight="bold">
              Contraindicaciones
            </Txt>
          </View>
          {data.contraindications.map((c) => {
            const label = CONTRA_LABEL[c.type] ?? { label: 'Precaución', tone: 'neutral' as const };
            return (
              <View key={c.id} style={{ gap: 4 }}>
                <Chip label={label.label} tone={label.tone} />
                <Txt variant="body" color="text">
                  {c.description}
                </Txt>
              </View>
            );
          })}
        </Card>
      ) : null}

      <References references={data.references} reviewedAt={data.reviewed_at} />
    </>
  );
}

function DiseaseView({ data }: { data: DiseaseDetail }) {
  const theme = useTheme();
  return (
    <>
      <Card style={{ gap: theme.space.sm }}>
        <Txt variant="title">{data.name}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Chip icon="pulse-outline" label={data.category} tone="primary" />
        </View>
      </Card>
      <Block title="Definición" text={data.definition} icon="book-outline" />
      <Block title="Causas" text={data.causes} icon="git-branch-outline" />
      <Bullets title="Factores de riesgo" items={data.risk_factors} icon="alert-circle-outline" tone="warning" />
      <Bullets title="Signos y síntomas" items={data.signs_symptoms} icon="thermometer-outline" tone="danger" />
      <Block title="Valoración de enfermería" text={data.nursing_assessment} icon="clipboard-outline" />
      <Block title="Cuidados de enfermería" text={data.nursing_care} icon="heart-outline" />
      <Block title="Prevención" text={data.prevention} icon="shield-checkmark-outline" />
      <Block title="Complicaciones" text={data.complications} icon="warning-outline" />
      <InfoNote tone="warning" title="¿Cuándo referir?" text={data.when_to_refer} />
      <References references={data.references} reviewedAt={data.reviewed_at} />
    </>
  );
}

function ProcedureView({ data }: { data: ProcedureDetail }) {
  const theme = useTheme();
  return (
    <>
      <Card style={{ gap: theme.space.sm }}>
        <Txt variant="title">{data.name}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Chip icon="hand-left-outline" label={data.category} tone="primary" />
        </View>
        <Txt variant="body" color="textMuted">
          {data.objective}
        </Txt>
      </Card>
      <Bullets title="Indicaciones" items={data.indications} icon="checkmark-circle-outline" tone="success" />
      <Bullets title="Contraindicaciones" items={data.contraindications} icon="close-circle-outline" tone="danger" />
      <Bullets title="Material" items={data.material} icon="cube-outline" />
      <Numbered title="Preparación" items={data.preparation} icon="list-outline" />
      <Numbered title="Pasos" items={data.steps} icon="footsteps-outline" />
      <Bullets title="Precauciones" items={data.precautions} icon="warning-outline" tone="warning" />
      <Bullets title="Cuidados posteriores y registro" items={data.aftercare} icon="heart-outline" />
      <References references={data.references} reviewedAt={data.reviewed_at} />
    </>
  );
}

function ScaleView({ data, onOpenCalculator }: { data: ScaleDetail; onOpenCalculator: (slug: string) => void }) {
  const theme = useTheme();
  return (
    <>
      <Card style={{ gap: theme.space.sm }}>
        <Txt variant="title">{data.full_name}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Chip icon="stats-chart-outline" label={data.name} tone="primary" />
        </View>
        <Txt variant="body" color="textMuted">
          {data.purpose}
        </Txt>
        <Txt variant="body" color="text">
          {data.description}
        </Txt>
        {data.calculator_slug ? (
          <AppButton
            label="Abrir calculadora de esta escala"
            icon="calculator-outline"
            onPress={() => onOpenCalculator(data.calculator_slug!)}
            size="sm"
          />
        ) : null}
      </Card>

      {data.items.length > 0 ? (
        <Card style={{ gap: theme.space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="list-outline" size={17} color={theme.colors.primary} />
            <Txt variant="subheading" weight="bold">
              Ítems y puntaje
            </Txt>
          </View>
          {data.items.map((item) => (
            <View key={item.key} style={{ gap: 6 }}>
              <Txt variant="small" weight="semibold" color="text">
                {item.label}
              </Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {item.options.map((option) => (
                  <Chip key={option.label} label={`${option.label} · ${option.points} pts`} />
                ))}
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      {data.bands.length > 0 ? (
        <Card style={{ gap: theme.space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="pulse-outline" size={17} color={theme.colors.primary} />
            <Txt variant="subheading" weight="bold">
              Interpretación
            </Txt>
          </View>
          {data.bands.map((band, index) => (
            <View key={index} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Chip label={`${band.min}–${band.max} puntos`} tone={BAND_TONE[band.tone] ?? 'neutral'} />
                <Txt variant="subheading" weight="semibold">
                  {band.label}
                </Txt>
              </View>
              <Txt variant="small" color="textMuted">
                {band.recommendation}
              </Txt>
            </View>
          ))}
        </Card>
      ) : null}

      {data.scoring_note ? <InfoNote tone="info" title="Cómo puntuar" text={data.scoring_note} /> : null}

      <References references={data.references} reviewedAt={data.reviewed_at} />
    </>
  );
}
