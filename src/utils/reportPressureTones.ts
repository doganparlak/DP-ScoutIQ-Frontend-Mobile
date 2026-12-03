import type { ThemeColors } from '@/theme';

export const reportPressureTones = ({ JADE, mode }: Pick<ThemeColors, 'JADE' | 'mode'>) => mode === 'dark'
    ? { dominant: '#AEF3D9', advantage: JADE, balanced: '#82B4A2', decline: '#6BA58F', loss: '#599581' }
    : { dominant: '#0B4938', advantage: JADE, balanced: '#366E5C', decline: '#427662', loss: '#497D6B' };
