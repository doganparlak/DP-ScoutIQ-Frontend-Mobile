import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text } from 'react-native';

export default function PlanManagementButton({ onPress, label, highlighted = false }: {
  onPress: () => void;
  label?: string;
  highlighted?: boolean;
}) {
  const styles = useThemedStyles(getStyles);
  const { t } = useTranslation();
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.button, highlighted && styles.highlighted, pressed && styles.pressed]}>
      <Text style={styles.label}>{label ?? t('managePlan', 'Manage Plan')}</Text>
    </Pressable>
  );
}

const getStyles = createThemedStyles(({ CARD, JADE, LINE, SELECTED }: ThemeColors) => StyleSheet.create({
  button: { flex: 1, minHeight: 44, backgroundColor: CARD, borderWidth: 1, borderColor: LINE,
    padding: 10, alignItems: 'center', justifyContent: 'center' },
  highlighted: { backgroundColor: SELECTED },
  label: { color: JADE, fontSize: 14, fontWeight: '600' },
  pressed: { opacity: .8 },
}));
