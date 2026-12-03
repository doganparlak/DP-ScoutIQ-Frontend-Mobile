import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import { StyleSheet, Text, View } from 'react-native';

type Metric = { label: string; value: string };

export default function TeamReportMetricGrid({ metrics }: { metrics: Metric[] }) {
  const styles = useThemedStyles(getStyles);
  if (!metrics.length) return null;

  const rows = Array.from({ length: Math.ceil(metrics.length / 2) }, (_, index) => metrics.slice(index * 2, index * 2 + 2));

  return (
    <View style={styles.grid}>
      {rows.map((row, index) => (
        <View key={index} style={styles.row}>
          {row.map(({ label, value }, column) => (
            <View key={column} style={styles.cell}>
              <Text style={styles.label}>{label}</Text>
              <Text style={styles.value}>{value}</Text>
            </View>
          ))}
          {row.length === 1 && rows.length > 1 && <View style={[styles.cell, styles.spacer]} />}
        </View>
      ))}
    </View>
  );
}

const getStyles = createThemedStyles(({ LINE, MUTED, RAIL, TEXT }: ThemeColors) => StyleSheet.create({
  grid: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  cell: { flex: 1, minWidth: 0, justifyContent: 'space-between', gap: 8, padding: 10,
    backgroundColor: RAIL, borderWidth: 1, borderColor: LINE },
  spacer: { opacity: 0 },
  label: { color: MUTED, fontSize: 13, lineHeight: 19 },
  value: { color: TEXT, fontSize: 19, lineHeight: 25, fontWeight: '600', fontVariant: ['tabular-nums'] },
}));
