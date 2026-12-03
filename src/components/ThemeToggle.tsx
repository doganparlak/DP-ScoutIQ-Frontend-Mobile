import { createThemedStyles, useThemedStyles, useThemePreference } from '@/theme';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export default function ThemeToggle({ compact = false }: { compact?: boolean } = {}) {
  const { mode, setMode } = useThemePreference();
  const { i18n } = useTranslation();
  const tr = i18n.language.startsWith('tr');
  const { styles } = useThemedStyles(getStyles);
  const title = tr ? 'Görünüm' : 'Theme';
  return (
    <View style={styles.row}>
      {!compact && <Text style={styles.label}>{title}</Text>}
      <View style={styles.segment} accessibilityRole="radiogroup" accessibilityLabel={title}>
        {([{ value: 'light', label: tr ? 'Açık' : 'Light' }, { value: 'dark', label: tr ? 'Koyu' : 'Dark' }] as const).map(({ value, label }) => (
          <Pressable key={value} testID={`${compact ? 'welcome' : 'panel'}-theme-${value}`} accessibilityRole="radio" accessibilityState={{ checked: mode === value }}
            onPress={() => setMode(value)} style={[styles.option, compact && styles.compactOption, mode === value && styles.selected, compact && mode === value && styles.compactSelected]}>
            <Text style={[styles.label, mode === value && styles.active]}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const getStyles = createThemedStyles(({ JADE, CARD, LINE, MUTED, SELECTED }) => ({
  styles: StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    label: { color: MUTED, fontSize: 12 },
    segment: { flexDirection: 'row', borderWidth: 1, borderColor: LINE, backgroundColor: CARD },
    option: { minWidth: 45, minHeight: 44, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
    compactOption: { minWidth: 56, paddingHorizontal: 9, borderBottomWidth: 2, borderColor: 'transparent' },
    selected: { backgroundColor: SELECTED },
    compactSelected: { borderBottomColor: JADE },
    active: { color: JADE, fontWeight: '600' },
  }),
}));
