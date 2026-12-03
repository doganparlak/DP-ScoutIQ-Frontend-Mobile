import type { Team } from '@/services/teamPool';
import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import { tableCellValue } from '@/utils/tableCellValue';
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import ReportPlayerPortrait from './ReportPlayerPortrait';
import TeamReportIdentity from './TeamReportIdentity';

export default function TeamReportCard({ team, matchCount, tr }: { team: Team; matchCount: number; tr: boolean }) {
  const { JADE, styles } = useThemedStyles(getModuleTheme);
  const [failedStadium, setFailedStadium] = useState<string>();
  const stadiumImage = team.stadiumImageUrl && team.stadiumImageUrl !== failedStadium ? team.stadiumImageUrl : undefined;
  const facts = [
    { label: tr ? 'Lig' : 'League', value: team.league },
    { label: tr ? 'Ülke' : 'Country', value: team.country },
    { label: tr ? 'Şehir' : 'City', value: team.city },
    { label: tr ? 'Kadro Mevcudu' : 'Squad Size', value: team.playerCount },
    { label: tr ? 'Stadyum' : 'Stadium', value: team.stadiumName },
  ].filter(({ value }) => tableCellValue(value) !== '');

  return (
    <View style={styles.overview} testID="team-report-overview">
      {stadiumImage ? (
        <View style={styles.hero} testID="team-report-stadium-hero">
          <View style={styles.photoViewport}>
            <Image source={{ uri: stadiumImage }} resizeMode="cover" style={styles.stadiumPhoto}
              onError={() => setFailedStadium(stadiumImage)}
              accessibilityLabel={team.stadiumName || (tr ? 'Stadyum' : 'Stadium')} />
          </View>
        </View>
      ) : (
        <View style={styles.heroFallback}><TeamReportIdentity team={team} /></View>
      )}

      <View style={styles.panel}>
        <View style={styles.context}>
          <Text style={styles.heading}>{tr ? 'Takım Bilgileri' : 'Team Details'}</Text>
          <Text style={styles.matchCount}>{matchCount} {tr ? 'seçili maç' : matchCount === 1 ? 'selected match' : 'selected matches'}</Text>
        </View>
        {facts.map(({ label, value }) => (
          <View key={label} style={styles.fact}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value}>{tableCellValue(value)}</Text>
          </View>
        ))}
      </View>

      {!!team.coachName && (
        <View style={styles.coach}>
          <ReportPlayerPortrait workspace imageUrl={team.coachImageUrl} accent={JADE} size={48} />
          <View style={styles.coachText}>
            <Text style={styles.label}>{tr ? 'Teknik Direktör' : 'Head Coach'}</Text>
            <Text style={[styles.value, styles.coachName]}>{team.coachName}</Text>
          </View>
        </View>
      )}
      <Text style={styles.brand}><Text style={styles.scout}>Scout</Text><Text style={styles.wise}>Wise</Text> {tr ? 'imzasıyla' : 'report'}</Text>
    </View>
  );
}

const getModuleTheme = createThemedStyles(({ JADE, LINE, MUTED, PANEL, RAIL, TEXT }: ThemeColors) => ({
  JADE,
  styles: StyleSheet.create({
    overview: { flexGrow: 1, gap: 12 },
    hero: { flexGrow: 1, flexBasis: 0, minHeight: 220, padding: 4, borderWidth: 1, borderColor: LINE, backgroundColor: RAIL },
    heroFallback: { flexGrow: 1, minHeight: 116, justifyContent: 'center', padding: 18, borderWidth: 1, borderColor: LINE, backgroundColor: RAIL },
    photoViewport: { flex: 1, overflow: 'hidden' },
    stadiumPhoto: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
    panel: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    context: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
      gap: 8, paddingHorizontal: 14, paddingVertical: 13, backgroundColor: RAIL },
    heading: { color: TEXT, fontSize: 16, fontWeight: '600' },
    matchCount: { color: JADE, fontSize: 12, fontWeight: '600' },
    fact: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 14, paddingVertical: 10,
      borderTopWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    label: { color: MUTED, fontSize: 13, lineHeight: 18 },
    value: { flex: 1, textAlign: 'right', color: TEXT, fontSize: 15, fontWeight: '600', lineHeight: 21 },
    coach: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    coachText: { flex: 1, gap: 3 },
    coachName: { textAlign: 'left', flex: 0 },
    brand: { color: MUTED, fontSize: 12, lineHeight: 18, textAlign: 'center' },
    scout: { color: TEXT, fontWeight: '600' },
    wise: { color: JADE, fontWeight: '600' },
  }),
}));
