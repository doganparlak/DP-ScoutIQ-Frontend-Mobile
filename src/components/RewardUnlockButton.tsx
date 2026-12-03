import { createThemedStyles, useThemedStyles } from '@/theme';
import { Play } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text } from 'react-native';
import ActionSpinner from './ActionSpinner';

export default function RewardUnlockButton({ loading, disabled, onPress, label }: {
  label?: string;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { JADE, styles } = useThemedStyles(getStyles);
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ busy: loading, disabled }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, (pressed || disabled) && styles.dimmed]}>
      {loading ? <ActionSpinner size={15} color={JADE} /> : <Play size={16} color={JADE} strokeWidth={2.4} />}
      <Text style={styles.label}>{loading ? t('scoutingRewardLoading') : label ?? t('scoutingRewardWatch')}</Text>
    </Pressable>
  );
}

const getStyles = createThemedStyles(({ JADE, SELECTED }) => ({
  JADE,
  styles: StyleSheet.create({
    button: { minHeight: 44, padding: 10, flexDirection: 'row', gap: 8,
      justifyContent: 'center', alignItems: 'center', backgroundColor: SELECTED, borderColor: JADE, borderWidth: 1 },
    label: { color: JADE, fontSize: 13, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
    dimmed: { opacity: .82 },
  }),
}));
