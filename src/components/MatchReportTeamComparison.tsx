import { formatReportNumber, formatReportPercent } from '@/utils/reportFormat';
import { tableCellValue } from '@/utils/tableCellValue';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { Check,ChevronDown,Shield } from 'lucide-react-native';
import { useState } from 'react';
import { Image,Pressable,StyleSheet,Text,View } from 'react-native';

import type { CompetitionMetricRank,MatchReportMetric,MatchReportTeam,PostMatchCardData } from '@/services/matchPool';
import { PlanUnlockBadges } from './LeaguePerformanceControls';
import { expectedMetricOrder,matchMetricLabel,teamMetricOrder } from '@/utils/matchReportMetrics';

const groups = [
  ['contribution_impact', 'Katkı ve Etki', 'Contribution & Impact'],
  ['shooting', 'Şut', 'Shooting'], ['passing', 'Pas', 'Passing'],
  ['set_pieces', 'Duran Toplar', 'Set Pieces'], ['defending', 'Savunma', 'Defending'],
  ['expected', 'Gelişmiş Metrikler', 'Advanced Metrics'], ['errors_discipline', 'Hatalar ve Disiplin', 'Errors & Discipline'],
] as const;
const opponentGroups = [
  ['opponent_profile', 'Rakip Oyun Profili', 'Opponent Playing Profile'],
  ['opponent_threat', 'Rakipten Gelen Tehdit', 'Opponent Threat'],
] as const;
type OpponentAccess = {onSelect:()=>void;placeholder:React.ReactNode};
type Period = 'overall' | 'first_half' | 'second_half';
function metrics(team: MatchReportTeam | undefined, section: string): MatchReportMetric[] {
  return section === 'expected' ? (team?.expected_metrics || []).filter(metric => metric.name !== 'Expected Goals Against (xGA)') : team?.categories?.[section] || [];
}
function numeric(value: unknown) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const raw = typeof value === 'string' ? value.trim() : value;
  const parsed = typeof raw === 'string' && (raw.startsWith('%') || raw.endsWith('%'))
    ? raw.replace(/%/g, '').replace(',', '.').trim()
    : raw;
  if (parsed === '') return null;
  const number = Number(parsed);
  return Number.isFinite(number) ? number : null;
}
function comparisonNames(left: MatchReportMetric[], right: MatchReportMetric[], mode: 'eitherNonzero' | 'bothNonzero' | 'recordedPair') {
  if (mode === 'eitherNonzero') {
    return [...new Set([...left, ...right].filter(({value}) => {
      const number = numeric(value);
      return number != null && number !== 0;
    }).map(({name}) => name))];
  }
  const rightValues = new Map(right.map(metric => [metric.name, numeric(metric.value)]));
  return [...new Set(left.filter(metric => {
    const lv = numeric(metric.value), rv = rightValues.get(metric.name);
    return lv != null && rv != null && (mode === 'recordedPair' || (lv !== 0 && rv !== 0));
  }).map(metric => metric.name))];
}
function format(value: unknown, tr: boolean, percentage: boolean) {
  const raw = typeof value === 'string' ? value.trim() : '';
  const explicitPercent = raw.startsWith('%') || raw.endsWith('%');
  const number = numeric(value);
  if (number == null) return tableCellValue(value == null ? undefined : String(value));
  const decimals = number !== 0 && Math.abs(number) < 0.01
    ? { maximumSignificantDigits: 2 }
    : { minimumFractionDigits: Number.isInteger(number) ? 0 : 2 };
  return percentage || explicitPercent ? formatReportPercent(number, tr, decimals) : formatReportNumber(number, tr, decimals);
}
function TeamHeading({ team, away, workspace }: { team?: MatchReportTeam; away?: boolean; workspace?: boolean }) {
  const themed = useThemedStyles(getModuleTheme);
  const {s, AWAY, ACCENT, JADE, TEXT} = themed;

  const [failed, setFailed] = useState(false);
  return <View style={s.teamHeading}>
    {team?.image_url && !failed ? <Image source={{ uri: team.image_url }} resizeMode="contain" style={s.logo} onError={() => setFailed(true)} /> : <Shield size={25} color={workspace ? JADE : away ? AWAY : ACCENT} />}
    <Text style={[s.teamName, { color: workspace ? TEXT : away ? AWAY : ACCENT }]}>{team?.name || '—'}</Text>
  </View>;
}
function CompetitionRank({rank,tr,color}:{rank:CompetitionMetricRank;tr:boolean;color:string}) {
  const {s}=useThemedStyles(getModuleTheme);
  const label=tr?`${rank.total_teams} takım arasında ${rank.position}. sıra`:`Rank ${rank.position} of ${rank.total_teams} teams`;
  return <Text accessibilityLabel={label} style={[s.rankPosition,{color}]}>{tr?`${rank.position}. sıra`:`Rank ${rank.position}`}</Text>;

}
export default function MatchReportTeamComparison({ data, tr, preMatch = false, workspace = preMatch, opponentAccess }: { workspace?: boolean; data: PostMatchCardData; tr: boolean; preMatch?: boolean; opponentAccess?: OpponentAccess }) {
  const themed = useThemedStyles(getModuleTheme);
  const {s, JADE, LINE, SELECTED} = themed;
  const ACCENT = workspace ? JADE : themed.ACCENT;
  const AWAY = workspace ? JADE : themed.AWAY;

  const [period, setPeriod] = useState<Period>('overall');
  const [section, setSection] = useState('contribution_impact');
  const [pickerOpen, setPickerOpen] = useState(false);
  const scoped = period === 'overall' ? data.teams : data.period_teams?.[period] || [];
  const home = data.teams.find(team => team.location === 'home') || data.teams[0];
  const away = data.teams.find(team => team.location === 'away') || data.teams[1];
  const homeScoped = scoped.find(team => team.id === home?.id);
  const awayScoped = scoped.find(team => team.id === away?.id);
  const mode = preMatch ? 'bothNonzero' : 'eitherNonzero';
  const available = groups.filter(([key]) => (!preMatch || key !== 'set_pieces') && (key !== 'expected' || period === 'overall') && comparisonNames(metrics(homeScoped, key), metrics(awayScoped, key), mode).length > 0);
  const sections = opponentAccess ? [...available, ...opponentGroups] : available;
  const active = sections.find(([key]) => key === section) || sections[0];
  const key = active?.[0] || '';
  const isOpponent = key.startsWith('opponent_');
  const left = metrics(homeScoped, key);
  const right = metrics(awayScoped, key);
  const preferred = key === 'expected' ? expectedMetricOrder : teamMetricOrder[key] || [];
  const rank = (name: string) => { const index = preferred.indexOf(name); return index < 0 ? preferred.length : index; };
  const names = comparisonNames(left, right, isOpponent ? 'recordedPair' : mode).sort((a, b) => rank(a) - rank(b));
  const periods: [Period, string][] = [['overall', tr ? 'Genel' : 'Overall'], ['first_half', tr ? '1. Yarı' : '1st Half'], ['second_half', tr ? '2. Yarı' : '2nd Half']];
  return <View style={s.page}>
    <View style={[s.controls, workspace && s.workspacePanel]}>
      {!workspace && <View style={s.rule} />}
      {!preMatch && <View style={[s.switch, workspace && s.workspaceOptions]}>{periods.map(([value, label]) => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: period === value }} onPress={() => { setPeriod(value); setPickerOpen(false); }} style={[s.option, workspace && s.workspaceOption, period === value && (workspace ? s.workspaceSelected : s.selected)]}><Text style={[s.optionText, period === value && { color: ACCENT }]}>{label}</Text></Pressable>)}</View>}
      <Text style={s.controlLabel}>{tr ? 'Analiz Bölümü' : 'Analysis Section'}</Text>
      <Pressable disabled={!sections.length} accessibilityRole="button" accessibilityLabel={tr ? 'Analiz bölümünü seç' : 'Select analysis section'} accessibilityState={{ expanded: pickerOpen, disabled: !sections.length }} onPress={() => setPickerOpen(!pickerOpen)} style={[s.selector, workspace && s.workspaceSelector]}><Text style={s.selectorText}>{active ? active[tr ? 1 : 2] : tr ? 'Veri bulunmuyor' : 'No data available'}</Text><ChevronDown size={18} color={ACCENT} style={pickerOpen ? { transform: [{ rotate: '180deg' }] } : undefined} /></Pressable>
      {pickerOpen && <View style={[s.options, workspace && s.workspaceOptions]}>{sections.map(([value, turkish, english]) => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: key === value }} onPress={() => { setSection(value); setPickerOpen(false); if (value.startsWith('opponent_')) opponentAccess?.onSelect(); }} style={[s.choice, key === value && { backgroundColor: `${ACCENT}15` }]}><Text style={[s.choiceText, key === value && { color: ACCENT }]}>{tr ? turkish : english}</Text>{value.startsWith('opponent_') && <PlanUnlockBadges plan="plus" rewardedUnlock tr={tr}/>}
        {key === value && <Check size={16} color={ACCENT} />}</Pressable>)}</View>}
    </View>
    {isOpponent && opponentAccess?.placeholder ? opponentAccess.placeholder : <View style={[s.table, workspace && s.workspaceTable]}>
      <View style={s.tableHeader}><TeamHeading team={home} workspace={workspace} /><Text style={s.metricHeading}>{tr ? 'Metrik' : 'Metric'}</Text><TeamHeading team={away} away workspace={workspace} /></View>
      {names.map(name => {
        const lm = left.find(metric => metric.name === name), rm = right.find(metric => metric.name === name);
        const lv = lm?.value, rv = rm?.value;
        const ln = numeric(lv), rn = numeric(rv);
        const comparable = key !== 'opponent_profile' && ln != null && rn != null && ln !== rn;
        const leftWins = comparable && ((key === 'errors_discipline' || key === 'opponent_threat') ? ln! < rn! : ln! > rn!);
        const rightWins = comparable && !leftWins;
        return <View key={name} style={s.row}>
          <View style={[s.value, workspace && s.workspaceValue, leftWins && (workspace ? { backgroundColor: SELECTED, borderColor: LINE } : { backgroundColor: `${ACCENT}22`, borderColor: `${ACCENT}70` })]}><Text style={[s.valueText, leftWins && { color: ACCENT }]}>{format(ln == null && mode === 'eitherNonzero' ? undefined : lv, tr, /%|percentage/i.test(name))}</Text>{preMatch && lm?.competition_rank && <><CompetitionRank rank={lm.competition_rank} tr={tr} color={themed.MUTED}/></>}</View>
          <Text style={s.metric}>{matchMetricLabel(name, tr ? 'tr' : 'en')}</Text>
          <View style={[s.value, workspace && s.workspaceValue, rightWins && (workspace ? { backgroundColor: SELECTED, borderColor: LINE } : { backgroundColor: `${AWAY}22`, borderColor: `${AWAY}70` })]}><Text style={[s.valueText, rightWins && { color: AWAY }]}>{format(rn == null && mode === 'eitherNonzero' ? undefined : rv, tr, /%|percentage/i.test(name))}</Text>{preMatch && rm?.competition_rank && <><CompetitionRank rank={rm.competition_rank} tr={tr} color={themed.MUTED}/></>}</View>
        </View>;
      })}
      {!names.length && <Text style={s.empty}>{tr ? period === 'overall' ? 'Bu bölüm için takım istatistiği bulunmuyor.' : 'Bu yarı için takım istatistiği bulunmuyor.' : 'No team statistics are available for this period.'}</Text>}
    </View>}
  </View>;
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {ACCENT, JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT, themeColor} = colors;

  const AWAY = themeColor('#38BDF8');

  const s = StyleSheet.create({
  workspacePanel: { borderRadius: 0, borderColor: LINE, backgroundColor: PANEL },
  workspaceSelector: { minHeight: 44, borderRadius: 0, borderColor: LINE, backgroundColor: RAIL },
  workspaceOptions: { borderRadius: 0, backgroundColor: PANEL },
  workspaceOption: { borderRadius: 0, minHeight: 44, justifyContent: 'center' },
  workspaceSelected: { borderColor: JADE, backgroundColor: SELECTED },
  workspaceTable: { borderRadius: 0, borderColor: LINE, backgroundColor: PANEL },
  workspaceValue: { borderRadius: 0, flexDirection: 'column', gap: 4 },

  page: { gap: 14 }, controls: { borderWidth: 1, borderColor: `${ACCENT}70`, borderRadius: 18, padding: 13, gap: 12 }, rule: { height: 3, backgroundColor: ACCENT, borderRadius: 3 },
  switch: { flexDirection: 'row', borderWidth: 1, borderColor: LINE, borderRadius: 14, padding: 4, gap: 3, backgroundColor: themeColor('rgba(0,0,0,.16)', 'surface') }, option: { flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 10, borderWidth: 1, borderColor: 'transparent' }, selected: { borderColor: `${ACCENT}60`, backgroundColor: `${ACCENT}20` }, optionText: { color: MUTED, fontSize: 12, fontWeight: '800' },
  controlLabel: { color: MUTED, fontSize: 11, fontWeight: '700' }, selector: { borderWidth: 1, borderColor: ACCENT, borderRadius: 13, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 8 }, selectorText: { flex: 1, color: TEXT, fontSize: 14, fontWeight: '700' }, options: { borderWidth: 1, borderColor: LINE, borderRadius: 12, overflow: 'hidden' }, choice: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 13 }, choiceText: { flex: 1, fontSize: 13, color: TEXT, fontWeight: '600' },
  table: { borderWidth: 1, borderColor: `${ACCENT}50`, borderRadius: 18, padding: 10, backgroundColor: themeColor('rgba(255,255,255,.015)', 'surface') }, tableHeader: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: LINE, paddingBottom: 13, marginBottom: 2, gap: 4 }, teamHeading: { flex: 1, alignItems: 'center', gap: 7 }, logo: { width: 36, height: 40 }, teamName: { fontSize: 11, fontWeight: '800', textAlign: 'center' }, metricHeading: { flex: 1.7, color: MUTED, fontSize: 10, textAlign: 'center', fontWeight: '800' },
  rankPosition: {color:MUTED,fontSize:10,fontWeight:'700',textAlign:'center',marginLeft:5},
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, borderBottomWidth: 1, borderBottomColor: LINE, paddingVertical: 10 }, value: { flex: 1, flexDirection:'row',alignItems:'center',justifyContent:'center',paddingVertical: 10, paddingHorizontal: 2, borderRadius: 10, borderWidth: 1, borderColor: 'transparent' }, valueText: { color: TEXT, fontSize: 13, fontWeight: '800', textAlign: 'center' }, metric: { flex: 1.7, color: TEXT, fontSize: 11, lineHeight: 17, fontWeight: '700', textAlign: 'center', paddingHorizontal: 3 }, empty: { color: MUTED, fontSize: 13, lineHeight: 20, textAlign: 'center', paddingVertical: 32 },
});
  return {ACCENT, JADE, LINE, SELECTED, MUTED, TEXT, AWAY, s, themeColor};
});
