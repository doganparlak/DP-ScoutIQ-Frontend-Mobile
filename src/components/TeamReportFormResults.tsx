import { formatReportPercent } from '@/utils/reportFormat';
import { formatMatchScore, matchDateOnly } from '@/services/matchPool';
import type { PlayedMatch } from '@/services/teamAnalysis';
import type { Team } from '@/services/teamPool';
import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import { StyleSheet, Text, View } from 'react-native';

function isHome(match: PlayedMatch, team: Team) {
  return match.homeTeamId != null ? String(match.homeTeamId) === team.id : match.homeTeam === team.name;
}

function result(match: PlayedMatch, team: Team) {
  const home = isHome(match, team);
  const scored = home ? match.homeScore : match.awayScore;
  const conceded = home ? match.awayScore : match.homeScore;
  if (scored == null || conceded == null) return '';
  return scored === conceded ? 'B' : scored > conceded ? 'G' : 'M';
}

function summarize(matches: PlayedMatch[], team: Team) {
  return matches.reduce((summary, match) => {
    const home = isHome(match, team);
    const outcome = result(match, team);
    summary.matches++;
    summary.goalsFor += (home ? match.homeScore : match.awayScore) ?? 0;
    summary.goalsAgainst += (home ? match.awayScore : match.homeScore) ?? 0;
    if (outcome === 'G') summary.wins++;
    if (outcome === 'B') summary.draws++;
    if (outcome === 'M') summary.losses++;
    return summary;
  }, { matches: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0 });
}

export default function TeamReportFormResults({ team, matches, tr }: { team: Team; matches: PlayedMatch[]; tr: boolean }) {
  const { styles, JADE, MUTED, SELECTED } = useThemedStyles(getModuleTheme);
  const chronological = [...matches].sort((a, b) => a.startingAt.localeCompare(b.startingAt));
  const total = summarize(matches, team);
  const summary = [
    { label: tr ? 'Maç' : 'Matches', value: total.matches },
    { label: tr ? 'Galibiyet Oranı' : 'Win Rate', value: formatReportPercent(total.matches ? total.wins / total.matches * 100 : 0, tr, { maximumFractionDigits: 0 }) },
    { label: tr ? 'Atılan Gol' : 'Goals For', value: total.goalsFor },
    { label: tr ? 'Yenilen Gol' : 'Goals Against', value: total.goalsAgainst },
  ];
  const splits = [
    { home: true, label: tr ? 'İç Saha' : 'Home' },
    { home: false, label: tr ? 'Deplasman' : 'Away' },
  ].map(split => ({ ...split, ...summarize(matches.filter(match => isHome(match, team) === split.home), team) }));
  const outcomeLabel = { G: tr ? 'G' : 'W', B: tr ? 'B' : 'D', M: tr ? 'M' : 'L', '': '' };
  const outcomeColor = { G: JADE, B: MUTED, M: MUTED, '': MUTED };
  const badge = (outcome: ReturnType<typeof result>) => (
    <View style={[styles.badge, outcome === 'G' && { backgroundColor: SELECTED }]}>
      <Text style={[styles.badgeLabel, { color: outcomeColor[outcome] }]}>{outcomeLabel[outcome]}</Text>
    </View>
  );

  if (!matches.length) {
    return <View style={styles.panel}><Text style={styles.empty}>{tr ? 'Analiz için maç seçilmedi.' : 'No matches selected for analysis.'}</Text></View>;
  }

  return (
    <View style={styles.page}>
      <View style={styles.panel}>
        <View style={styles.header}>
          <Text style={styles.title}>{tr ? 'Form Özeti' : 'Form Summary'}</Text>
          <Text style={styles.caption}>{tr ? 'Eskiden yeniye' : 'Oldest first'}</Text>
        </View>
        <View style={styles.sequence}>
          {chronological.map(match => <View key={match.fixtureId}>{badge(result(match, team))}</View>)}
        </View>
        <View style={styles.summary}>
          {summary.map(item => (
            <View key={item.label} style={styles.stat}>
              <Text style={styles.caption}>{item.label}</Text>
              <Text style={styles.number}>{item.value}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.panel}>
        <View style={styles.header}>
          <Text style={styles.title}>{tr ? 'İç Saha ve Deplasman' : 'Home & Away'}</Text>
        </View>
        <View style={styles.tableHead}>
          <Text style={[styles.caption, styles.venue]}>{tr ? 'Saha' : 'Venue'}</Text>
          <Text style={styles.columnLabel}>{tr ? 'Maç' : 'MP'}</Text>
          <Text accessibilityLabel={tr ? 'Galibiyet' : 'Wins'} style={styles.columnLabel}>{outcomeLabel.G}</Text>
          <Text accessibilityLabel={tr ? 'Beraberlik' : 'Draws'} style={styles.columnLabel}>{outcomeLabel.B}</Text>
          <Text accessibilityLabel={tr ? 'Mağlubiyet' : 'Losses'} style={styles.columnLabel}>{outcomeLabel.M}</Text>
          <Text style={[styles.columnLabel, styles.goals]}>{tr ? 'Gol' : 'Goals'}</Text>
        </View>
        {splits.map(split => (
          <View key={split.label} style={styles.tableRow}>
            <Text style={[styles.cell, styles.venue]}>{split.label}</Text>
            {[split.matches, split.wins, split.draws, split.losses].map((value, i) => (
              <Text key={i} style={[styles.cell, styles.column]}>{value}</Text>
            ))}
            <Text style={[styles.cell, styles.column, styles.goals]}>{split.goalsFor}–{split.goalsAgainst}</Text>
          </View>
        ))}
      </View>

      <View style={styles.panel}>
        <View style={styles.header}><Text style={styles.title}>{tr ? 'Maç Sonuçları' : 'Match Results'}</Text></View>
        {chronological.map(match => {
          const home = isHome(match, team);
          return (
            <View key={match.fixtureId} style={styles.match}>
              <View style={styles.venue}>
                <Text style={styles.opponent}>{home ? match.awayTeam : match.homeTeam}</Text>
                <Text style={styles.caption}>{[match.league, matchDateOnly(match.startingAt), home ? splits[0].label : splits[1].label].filter(Boolean).join(' · ')}</Text>
              </View>
              <Text style={styles.score}>{formatMatchScore(match.homeScore, match.awayScore)}</Text>
              {badge(result(match, team))}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const getModuleTheme = createThemedStyles(({ JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT }: ThemeColors) => ({
  JADE, MUTED, SELECTED,
  styles: StyleSheet.create({
    page: { gap: 12 },
    panel: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
      gap: 5, padding: 12, backgroundColor: RAIL, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    title: { color: TEXT, fontSize: 15, fontWeight: '600' },
    caption: { color: MUTED, fontSize: 12, lineHeight: 17 },
    sequence: { padding: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    badge: { minWidth: 27, height: 27, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center',
      backgroundColor: RAIL, borderWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    badgeLabel: { fontSize: 12, fontWeight: '700' },
    summary: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    stat: { flexBasis: '50%', paddingHorizontal: 12, paddingVertical: 8, gap: 3 },
    number: { color: TEXT, fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
    tableHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8 },
    tableRow: { flexDirection: 'row', alignItems: 'center', padding: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    venue: { flex: 1, gap: 3 },
    column: { width: 30, textAlign: 'center' },
    columnLabel: { width: 30, textAlign: 'center', color: MUTED, fontSize: 11 },
    goals: { width: 42 },
    cell: { color: TEXT, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
    match: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    opponent: { color: TEXT, fontSize: 14, fontWeight: '600' },
    score: { color: TEXT, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
    empty: { color: MUTED, padding: 12, fontSize: 13, lineHeight: 19 },
  }),
}));
