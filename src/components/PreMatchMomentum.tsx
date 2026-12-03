import type { PostMatchCardData, PreMatchMomentumRow } from '@/services/matchPool';
import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import { formatNarrativeNumbers } from '@/utils/narrativeNumbers';
import { reportPressureTones } from '@/utils/reportPressureTones';
import { sportmonksTeamImage } from '@/utils/sportmonksImages';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import ActionSpinner from './ActionSpinner';
import MatchCrest from './MatchCrest';
import { usePreMatchSection } from './PreMatchReportContext';
import TeamReportLockedDetail from './TeamReportLockedDetail';

const periods = Array.from({ length: 10 }, (_, index) => index === 9 ? '90+' : `${index === 0 ? 0 : index * 10 + 1}-${(index + 1) * 10}`);

function thresholds(rows: PreMatchMomentumRow[]) {
  const values = rows.map(row => Math.abs(row.average_net_pressure)).filter(value => value > Number.EPSILON).sort((a, b) => a - b);
  if (!values.length) return null;
  const balanced = values[Math.floor((values.length - 1) * .25)] || Number.EPSILON;
  return { balanced, strong: values[Math.floor((values.length - 1) * .75)] || balanced };
}

export default function PreMatchMomentum({ data, tr, free, onOpenPlans }: {
  data: PostMatchCardData;
  tr: boolean;
  free: boolean;
  onOpenPlans: () => void;
}) {
  const { JADE, tones, styles } = useThemedStyles(getModuleTheme);
  const { result, error, onRetry } = usePreMatchSection('momentum');

  if (!result || error) {
    return (
      <View style={styles.feedback}>
        {!error && <ActionSpinner size={25} color={JADE} />}
        <Text style={styles.caption}>{error
          ? (tr ? 'Momentum yüklenemedi.' : 'Unable to load momentum.')
          : (tr ? 'Momentum hazırlanıyor…' : 'Preparing momentum…')}</Text>
        {error && <Pressable accessibilityRole="button" style={styles.retry} onPress={onRetry}>
          <Text style={styles.retryLabel}>{tr ? 'Tekrar Dene' : 'Try Again'}</Text>
        </Pressable>}
      </View>
    );
  }

  const teams = [...data.teams].sort((a, b) => Number(a.location !== 'home') - Number(b.location !== 'home')).slice(0, 2)
    .map(team => {
      const rows = result.teams.find(usage => usage.team_id === team.id)?.momentum ?? [];
      return { team, rows, levels: thresholds(rows) };
    });

  function trend(value: number, levels: NonNullable<ReturnType<typeof thresholds>>) {
    if (Math.abs(value) < levels.balanced) return { label: tr ? 'Dengeli' : 'Balanced', color: tones.balanced };
    if (value >= levels.strong) return { label: tr ? 'Belirgin üstünlük' : 'Clear dominance', color: tones.dominant };
    if (value > 0) return { label: tr ? 'Hafif üstünlük' : 'Slight dominance', color: tones.advantage };
    if (Math.abs(value) >= levels.strong) return { label: tr ? 'Baskı kaybı' : 'Pressure lost', color: tones.loss };
    return { label: tr ? 'Hafif gerileme' : 'Slight decline', color: tones.decline };
  }

  return (
    <View style={styles.page}>
      {!free && (
        <View style={styles.panel}>
          <View style={styles.header}><Text style={styles.title}>{tr ? 'Maç Okuması' : 'Match Outlook'}</Text></View>
          <Text style={styles.narrative}>{formatNarrativeNumbers(result.perspective?.match_outlook || (tr
            ? 'Bu maç için baskı değerlendirmesi oluşturacak yeterli veri bulunmuyor.'
            : 'Insufficient pressure data for a match outlook.'), tr ? 'tr' : 'en')}</Text>
        </View>
      )}
      <View style={styles.panel}>
        <View style={styles.header}><Text style={styles.title}>{tr ? '10 Dakikalık Baskı Özeti' : '10-minute Pressure Summary'}</Text></View>
        <View style={[styles.row, styles.tableHeader]}>
          <Text style={[styles.minute, styles.caption]}>{tr ? 'Dk.' : 'Min'}</Text>
          {teams.map(({ team }) => (
            <View key={team.id} style={styles.sideHeader}>
              <MatchCrest imageUrl={team.image_url} fallback={sportmonksTeamImage(team.id)} size={23} />
              <Text style={styles.teamName}>{team.name}</Text>
            </View>
          ))}
        </View>
        {periods.map(period => (
          <View key={period} style={styles.row}>
            <Text style={[styles.minute, styles.period]}>{period.replace('-', '–')}′</Text>
            {teams.map(({ team, rows, levels }) => {
              const row = rows.find(entry => entry.period === period);
              const pressure = row && levels ? trend(row.average_net_pressure, levels) : null;
              const goals = [
                row?.goals_for ? `${row.goals_for} ${tr ? 'atılan' : 'scored'}` : '',
                row?.goals_against ? `${row.goals_against} ${tr ? 'yenilen' : 'conceded'}` : '',
              ].filter(Boolean).join(' · ');
              return (
                <View key={team.id} style={styles.cell}>
                  {!!pressure && <Text style={[styles.trend, { color: pressure.color }]}>{pressure.label}</Text>}
                  {!!goals && <Text style={styles.caption}>{goals}</Text>}
                </View>
              );
            })}
          </View>
        ))}
      </View>
      {free && <TeamReportLockedDetail tr={tr} kind="momentum" onOpenPlans={onOpenPlans} />}
    </View>
  );
}

const getModuleTheme = createThemedStyles(({ JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT, mode }: ThemeColors) => ({
  JADE,
  tones: reportPressureTones({ JADE, mode }),
  styles: StyleSheet.create({
    page: { gap: 12 },
    panel: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    header: { padding: 13, backgroundColor: RAIL },
    title: { color: TEXT, fontSize: 15, fontWeight: '600' },
    narrative: { color: TEXT, fontSize: 14, lineHeight: 22, padding: 13, borderTopWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    caption: { color: MUTED, fontSize: 12, lineHeight: 17 },
    feedback: { alignItems: 'center', padding: 24, gap: 12 },
    retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderWidth: 1, borderColor: JADE, backgroundColor: SELECTED },
    retryLabel: { color: JADE, fontSize: 13, fontWeight: '600' },
    row: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    tableHeader: { backgroundColor: RAIL },
    minute: { width: 48, paddingHorizontal: 3, textAlign: 'center', alignSelf: 'center' },
    period: { color: TEXT, fontSize: 12, fontWeight: '500', fontVariant: ['tabular-nums'] },
    sideHeader: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7, padding: 8,
      borderLeftWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    teamName: { flex: 1, color: TEXT, fontSize: 12, lineHeight: 17, fontWeight: '600' },
    cell: { flex: 1, minWidth: 0, minHeight: 43, justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 9, gap: 4,
      borderLeftWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    trend: { fontSize: 12, lineHeight: 17, fontWeight: '600' },
  }),
}));
