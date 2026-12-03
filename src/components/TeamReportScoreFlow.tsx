import { formatReportPercent } from '@/utils/reportFormat';
import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import { StyleSheet, Text, View } from 'react-native';

type ScoreState = { key: string; minutes: number; share: number };

const states = [
  { key: 'ahead', tr: 'Öndeyken', en: 'Ahead' },
  { key: 'level', tr: 'Beraberlikte', en: 'Level' },
  { key: 'behind', tr: 'Gerideyken', en: 'Behind' },
] as const;

export default function TeamReportScoreFlow({ profile, tr }: { profile?: { states: ScoreState[] }; tr: boolean }) {
  const { styles } = useThemedStyles(getModuleTheme);
  const locale = tr ? 'tr-TR' : 'en-GB';
  const scoreStates = profile?.states ?? [];
  const rows = states.map(state => {
    const values = scoreStates.find(row => row.key === state.key);
    return { ...state, share: values?.share ?? 0, minutes: values?.minutes ?? 0 };
  });

  if (!scoreStates.length) {
    return <View style={styles.panel}><Text style={styles.empty}>
      {tr ? 'Skor akışı verisi bulunamadı.' : 'No score-flow data available.'}
    </Text></View>;
  }

  const totalMinutes = rows.reduce((total, state) => total + state.minutes, 0);
  const minutesLabel = (minutes: number) =>
    `${minutes.toLocaleString(locale, { maximumFractionDigits: 1 })} ${tr ? 'dakika' : 'minutes'}`;

  return (
    <View style={styles.panel} testID="team-report-score-flow">
      <View style={styles.header}>
        <Text style={styles.summaryLabel}>{tr ? 'Skora Göre Oynanan Süre' : 'Time by Score State'}</Text>
        <Text style={styles.total}>{minutesLabel(totalMinutes)}</Text>
        <Text style={styles.caption}>{tr ? 'Toplam kayıtlı süre' : 'Total recorded time'}</Text>
      </View>
      {rows.map(row => {
        const share = Math.max(0, Math.min(row.share, 100));
        return (
          <View key={row.key} style={styles.row} testID={`team-report-score-state-${row.key}`}>
            <View style={styles.rowHeader}>
              <View style={styles.detail}>
                <Text style={styles.label}>{tr ? row.tr : row.en}</Text>
                <Text style={styles.caption}>{minutesLabel(row.minutes)}</Text>
              </View>
              <Text style={styles.share}>{formatReportPercent(row.share, tr, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</Text>
            </View>
            <View style={styles.track} accessible={false}>
              <View style={[styles.fill, { width: `${share}%` }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const getModuleTheme = createThemedStyles(({ JADE, LINE, MUTED, PANEL, RAIL, TEXT }: ThemeColors) => ({
  styles: StyleSheet.create({
    panel: { flexGrow: 1, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    header: { flexGrow: 1, justifyContent: 'center', minHeight: 130, padding: 18, gap: 6, backgroundColor: RAIL },
    summaryLabel: { color: TEXT, fontSize: 15, fontWeight: '600' },
    total: { color: TEXT, fontSize: 29, fontWeight: '600', fontVariant: ['tabular-nums'] },
    row: { flexGrow: 1, minHeight: 104, justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 16, gap: 14,
      borderTopWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    rowHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    detail: { flex: 1, gap: 4 },
    label: { color: TEXT, fontSize: 15, fontWeight: '600' },
    caption: { color: MUTED, fontSize: 13, lineHeight: 18 },
    share: { color: TEXT, fontSize: 24, fontWeight: '600', fontVariant: ['tabular-nums'] },
    track: { height: 6, backgroundColor: LINE, overflow: 'hidden' },
    fill: { height: '100%', backgroundColor: JADE },
    empty: { color: MUTED, fontSize: 13, lineHeight: 19, padding: 14 },
  }),
}));
