import { createThemedStyles, useThemedStyles } from '@/theme';
import { StyleSheet, Text } from 'react-native';

export type FitVerdict = {
  key: 'very_strong' | 'strong' | 'conditional' | 'limited' | 'weak';
  label: string;
};

export default function ProFitVerdict({ verdict }: { verdict?: FitVerdict | null }) {
  const styles = useThemedStyles(getStyles);
  const label = verdict?.label?.trim();
  if (!label) return null;

  return <Text testID="pro-fit-verdict" style={styles.badge}>{label}</Text>;
}

const getStyles = createThemedStyles(({ JADE, SELECTED }) => StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    flexShrink: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: JADE,
    borderRadius: 3,
    color: JADE,
    backgroundColor: SELECTED,
    fontSize: 13,
    fontWeight: '600',
  },
}));
