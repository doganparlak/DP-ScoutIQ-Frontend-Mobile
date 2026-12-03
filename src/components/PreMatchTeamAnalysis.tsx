import type { PostMatchCardData } from '@/services/matchPool';
import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import { compactSavedExplanation } from '@/utils/compactSavedExplanation';
import { formatNarrativeNumbers } from '@/utils/narrativeNumbers';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import ActionSpinner from './ActionSpinner';
import { MatchReportSelector } from './MatchReportPlayerAnalysis';
import { usePreMatchSection } from './PreMatchReportContext';
import TeamReportLockedDetail from './TeamReportLockedDetail';

type Props = {
  data: PostMatchCardData;
  tr: boolean;
  free: boolean;
  onOpenPlans: () => void;
};

export default function PreMatchTeamAnalysis({data, tr, free, onOpenPlans}: Props) {
  const {ACCENT, s} = useThemedStyles(getModuleTheme);
  const {result, error, loading, onRetry} = usePreMatchSection('team_analysis');
  const [teamId, setTeamId] = useState<number>();
  const [width, setWidth] = useState(0);
  const teams = [...data.teams].sort((a, b) => Number(a.location !== 'home') - Number(b.location !== 'home'));
  const team = teams.find(candidate => candidate.id === teamId) ?? teams[0];
  const analysis = result?.teams[String(team?.id)];
  const strategy = analysis?.strategy && !result?.compact_strategy
    ? compactSavedExplanation(analysis.strategy)
    : analysis?.strategy;
  const sections = [
    {key: 'strength' as const, title: tr ? 'Güçlü Yönler' : 'Strengths'},
    {key: 'weakness' as const, title: tr ? 'Zayıf Yönler & Riskler' : 'Weaknesses & Risks'},
  ];
  const wide = width >= 580;

  return <View style={s.page} onLayout={event => setWidth(Math.round(event.nativeEvent.layout.width))}>
    <View style={s.selectorPanel}>
      <MatchReportSelector workspace
        label={tr ? 'Takım Seçimi' : 'Select Team'}
        value={team?.name || '—'}
        imageUrl={team?.image_url}
        options={teams.map(option => ({
          id: option.id,
          name: option.name,
          detail: option.location === 'away' ? (tr ? 'Deplasman' : 'Away') : (tr ? 'Ev Sahibi' : 'Home'),
        }))}
        onSelect={setTeamId} accent={ACCENT} tr={tr}
      />
    </View>

    {loading ? <View style={s.feedback}>
      <ActionSpinner size={25} color={ACCENT}/>
      <Text style={s.body}>{tr ? 'Takım analizi hazırlanıyor…' : 'Preparing team analysis…'}</Text>
    </View> : error ? <View style={s.feedback}>
      <Text style={s.body}>{tr ? 'Takım analizi yüklenemedi.' : 'Unable to load team analysis.'}</Text>
      <Pressable accessibilityRole="button" onPress={onRetry} style={s.retry}>
        <Text style={{color: ACCENT}}>{tr ? 'Tekrar Dene' : 'Try Again'}</Text>
      </Pressable>
    </View> : <>
      <View style={[s.findingsLayout, wide && s.columns]}>
        {sections.map(({key, title}) => {
          const findings = analysis?.findings?.[key]?.slice(0, 2) ?? [];
          return <View key={key} style={wide && s.column}>
            {key === 'weakness' && free
              ? <TeamReportLockedDetail tr={tr} kind="teamRisks" onOpenPlans={onOpenPlans}/>
              : <View style={s.section}>
                <View style={s.sectionHeader}>
                  <Text accessibilityRole="header" style={s.sectionTitle}>{title}</Text>
                </View>
                <View style={s.findingList}>
                  {findings.length ? findings.map(finding => <View key={finding.id} style={s.finding}>
                    <View style={s.findingText}>
                      <Text style={s.findingTitle}>{finding.title}</Text>
                      <Text style={s.body}>{finding.description}</Text>
                    </View>
                  </View>) : <Text style={s.body}>
                    {tr ? 'Bu bölüm için yeterli maç verisi bulunamadı.' : 'There is not enough match data for this section.'}
                  </Text>}
                </View>
              </View>}
          </View>;
        })}
      </View>
      <View style={s.section}>
        <View style={s.sectionHeader}>
          <Text accessibilityRole="header" style={s.sectionTitle}>
            {tr ? 'Rakibe Karşı Plan' : 'Plan Against the Opponent'}
          </Text>
        </View>
        <View style={s.findingList}>
          <View style={s.finding}>
            <Text style={[s.findingText, s.body]}>
              {formatNarrativeNumbers(strategy || '—', tr ? 'tr' : 'en')}
            </Text>
          </View>
        </View>
      </View>
    </>}
  </View>;
}

const getModuleTheme = createThemedStyles(({JADE: ACCENT, LINE, PANEL, RAIL, TEXT}: ThemeColors) => {
  const s = StyleSheet.create({
    page: {gap: 14},
    selectorPanel: {padding: 14, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL},
    findingsLayout: {gap: 12},
    columns: {flexDirection: 'row'},
    column: {flex: 1, minWidth: 0},
    section: {flex: 1, borderColor: LINE, backgroundColor: PANEL, borderWidth: 1, overflow: 'hidden'},
    sectionHeader: {backgroundColor: RAIL, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: LINE, flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 12, paddingHorizontal: 14},
    sectionTitle: {flex: 1, color: TEXT, fontSize: 15, fontWeight: '600'},
    findingList: {padding: 10, gap: 8},
    finding: {flexDirection: 'row', gap: 10, padding: 11, backgroundColor: RAIL, borderColor: LINE, borderWidth: 1},
    findingText: {flex: 1, minWidth: 0, gap: 4},
    findingTitle: {color: TEXT, fontSize: 14, fontWeight: '800'},
    body: {color: TEXT, fontSize: 14, lineHeight: 21},
    feedback: {paddingVertical: 40, alignItems: 'center', gap: 14},
    retry: {borderWidth: 1, borderColor: LINE, minHeight: 44, justifyContent: 'center', paddingHorizontal: 14},
  });
  return {ACCENT, s};
});
