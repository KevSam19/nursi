import { create } from 'zustand';

export type PulsiMood =
  | 'feliz'
  | 'saludando'
  | 'pensando'
  | 'explicando'
  | 'celebrando'
  | 'sorprendido'
  | 'confundido'
  | 'estudiando'
  | 'descansando'
  | 'motivando';

export type Celebration = {
  id: string;
  title: string;
  message: string;
  mood: PulsiMood;
  xp?: number;
};

type PulsiState = {
  mood: PulsiMood;
  queue: Celebration[];
  current: Celebration | null;
  celebrate: (input: Omit<Celebration, 'id'>) => void;
  dismiss: () => void;
};

let seq = 0;

export const usePulsiStore = create<PulsiState>((set, get) => ({
  mood: 'feliz',
  queue: [],
  current: null,
  celebrate: (input) => {
    seq += 1;
    const item: Celebration = { ...input, id: `pulsi_${Date.now()}_${seq}` };
    const state = get();
    if (state.current) {
      set({ queue: [...state.queue, item] });
    } else {
      set({ current: item, mood: input.mood });
    }
  },
  dismiss: () => {
    const [next, ...rest] = get().queue;
    set({ current: next ?? null, queue: rest, mood: next?.mood ?? 'feliz' });
  },
}));

export function celebrateAchievements(achievements: Array<{ title: string; description: string; xp_reward: number }>): void {
  if (achievements.length === 0) return;
  const first = achievements[0];
  if (!first) return;
  const extra = achievements.length > 1 ? ` y ${achievements.length - 1} logro(s) más` : '';
  const totalXp = achievements.reduce((sum, a) => sum + a.xp_reward, 0);
  usePulsiStore.getState().celebrate({
    title: achievements.length === 1 ? `¡Logro desbloqueado! ${first.title}` : `¡${achievements.length} logros desbloqueados!`,
    message: `${first.description}${extra}. Ganaste ${totalXp} XP.`,
    mood: 'celebrando',
    xp: totalXp,
  });
}

export function celebrateLevelUp(level: number, title: string): void {
  usePulsiStore.getState().celebrate({
    title: `¡Subiste a nivel ${level}!`,
    message: `Ahora eres ${title}. Sigue así, tu constancia está dando frutos.`,
    mood: 'celebrando',
  });
}
