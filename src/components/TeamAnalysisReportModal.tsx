import { portraitUrl } from '@/utils/sportmonksImages';
import { useReportReward } from '@/ads/useReportReward';
import ReportRewardProvider from './ReportRewardProvider';
import { matchPoolRequest,type Plan } from '@/services/api';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { ChevronLeft,ChevronRight,X } from "lucide-react-native";
import { useEffect,useRef,useState } from "react";
import {
FlatList,
Modal,
Pressable,
ScrollView,
StyleSheet,
Text,
View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import TeamReportAssessment,{ type TeamAssessment } from './TeamReportAssessment';
import { TeamReportPlayerData,TeamReportTeamData } from './TeamReportData';
import TeamReportFormResults from './TeamReportFormResults';
import TeamReportMomentum from './TeamReportMomentum';
import TeamReportScoreFlow from './TeamReportScoreFlow';
import TeamReportSquad from './TeamReportSquad';
import TeamReportTacticalProfile from './TeamReportTacticalProfile';

import type { PlayedMatch } from "@/services/teamAnalysis";
import { getTeamCard, type Team } from "@/services/teamPool";
import type { PostMatchCardData } from "@/services/matchPool";
import ActionSpinner from "./ActionSpinner";
import TeamReportCard from "./TeamReportCard";
import TeamReportIdentity from './TeamReportIdentity';

const sections = [
  { key: 'team', tr: 'Takım Kartı', en: 'Team Card' },
  { key: 'form', tr: 'Form ve Sonuçlar', en: 'Form & Results' },
  { key: 'squad', tr: 'Kadro ve Taktik', en: 'Squad & Tactics' },
  { key: 'perspectives', tr: 'Oyuncu Değerlendirmeleri', en: 'Player Assessments', reward: 'thirdSquadPlayer' },
  { key: 'momentum', tr: 'Momentum', en: 'Momentum' },
  { key: 'score-flow', tr: 'Skor Akışı', en: 'Score Flow' },
  { key: 'attack', tr: 'Hücum Profili', en: 'Attack Profile', reward: 'attack' },
  { key: 'defense', tr: 'Savunma Profili', en: 'Defense Profile', reward: 'defense' },
  { key: 'strengths', tr: 'Güçlü Yönler', en: 'Strengths', reward: 'strengths' },
  { key: 'weaknesses', tr: 'Zayıf Yönler', en: 'Weaknesses', reward: 'weaknesses' },
  { key: 'team-data', tr: 'Takım Verileri', en: 'Team Data', reward: 'opponentData' },
  { key: 'player-data', tr: 'Oyuncu Verileri', en: 'Player Data' },
] as const;
export default function TeamAnalysisReportModal({
  team,
  matches,
  data,
  loading,
  error,
  tr,
  plan,
  onOpenPlans,
  onClose,
}: {
  team: Team;
  matches: PlayedMatch[];
  data: any;
  loading: boolean;
  error: string;
  tr: boolean;
  plan: Plan;
  onOpenPlans: () => void;
  onClose: () => void;
}) {
  const { styles, JADE, MUTED } = useThemedStyles(getModuleTheme);
  const locale = tr ? 'tr' : 'en';

  const [page, setPage] = useState(0);
  const section = sections[page];
  const [assessment,setAssessment]=useState<TeamAssessment|null>(null),[assessmentError,setAssessmentError]=useState(false),[assessmentRequested,setAssessmentRequested]=useState(false),[assessmentRetry,setAssessmentRetry]=useState(0);
  useEffect(()=>{if(section.key==='strengths'||section.key==='weaknesses')setAssessmentRequested(true);},[section.key]);
  const [coachLookup, setCoachLookup] = useState<Team | null>(null);
  const coachName = team.coachName?.trim();
  const recordedCoach = coachName && !portraitUrl(team.coachImageUrl)
    ? (data?.reports as PostMatchCardData[] | undefined)
      ?.flatMap(report => report.coaches ?? [])
      .find(coach => String(coach.meta?.participant_id) === team.id && !!portraitUrl(coach.image_path) &&
        [coach.display_name, coach.name].some(name => name?.trim() === coachName))?.image_path
    : undefined;
  const coachImageUrl = portraitUrl(team.coachImageUrl) || recordedCoach ||
    (coachLookup?.id === team.id && coachLookup.coachName?.trim() === coachName ? coachLookup.coachImageUrl : null);
  const needsCoachLookup = !!coachName && !portraitUrl(team.coachImageUrl) && !recordedCoach;
  useEffect(() => {
    if (!needsCoachLookup || !Number(team.id)) return;
    let active = true;
    getTeamCard(Number(team.id)).then(result => {
      if (active) setCoachLookup(result);
    }).catch(() => {});
    return () => { active = false; };
  }, [team.id, needsCoachLookup]);
  const teamWithCoach = {...team, coachImageUrl};
  const matchKey=matches.map(m=>m.fixtureId).join(',');
  const reward = useReportReward(
    JSON.stringify(['team', data?.reportId ?? team.id, team.leagueId, matchKey, tr]),
    'reward' in section ? section.reward : undefined,
    plan === 'Free',
  );
  const rewardedAssessment = reward.isUnlocked('strengths') || reward.isUnlocked('weaknesses');
  useEffect(()=>{
    if(!assessmentRequested||!data?.reports?.length)return;
    let cancelled=false;setAssessment(null);setAssessmentError(false);
    matchPoolRequest<TeamAssessment>(`/team-analysis/report-profile/assessment?rewarded=${rewardedAssessment}`,{teamId:Number(team.id),leagueId:team.leagueId,fixtureIds:matches.map(m=>m.fixtureId),reportId:data?.reportId}).then(result=>{if(!cancelled)setAssessment(result);}).catch(()=>{if(!cancelled)setAssessmentError(true);});
    return()=>{cancelled=true;};
  },[assessmentRequested,assessmentRetry,team.id,matchKey,tr,data?.reports,plan,rewardedAssessment]);
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const [tabRailWidth, setTabRailWidth] = useState(0);
  const pager = useRef<FlatList<(typeof sections)[number]>>(null);
  const tabs = useRef<ScrollView>(null);
  const tabOffsets = useRef<Partial<Record<(typeof sections)[number]['key'], { x: number; width: number }>>>({});
  const lastPage = sections.length - 1;

  useEffect(() => {
    const tab = tabOffsets.current[section.key];
    if (tab && tabRailWidth) {
      tabs.current?.scrollTo({ x: Math.max(0, tab.x + (tab.width - tabRailWidth) / 2), animated: true });
    }
  }, [section.key, tabRailWidth, locale]);

  const go = (index: number) => {
    const next = Math.max(0, Math.min(lastPage, index));
    setPage(next);
    if (width) pager.current?.scrollToOffset({ offset: next * width, animated: false });
  };

  const renderPage = (key: (typeof sections)[number]['key']) => {
    if (key === 'team') return <TeamReportCard team={teamWithCoach} matchCount={matches.length} tr={tr} />;
    if (key === 'form') return <TeamReportFormResults team={team} matches={matches} tr={tr} />;

    const reports = data?.reports ?? [];
    const free = plan === 'Free';
    if (reports.length && (key === 'attack' || key === 'defense')) {
      return <TeamReportTacticalProfile team={team} matches={matches} tr={tr} kind={key} active={section.key === key}
        rewarded={reward.isUnlocked(key)} free={free} onOpenPlans={onOpenPlans} reportId={data?.reportId} />;
    }
    if (reports.length && (key === 'strengths' || key === 'weaknesses')) {
      return <TeamReportAssessment tr={tr} weak={key === 'weaknesses'} profile={assessment?.[key]}
        error={assessmentError} onRetry={() => setAssessmentRetry(value => value + 1)}
        free={free && !reward.isUnlocked(key)} onOpenPlans={onOpenPlans} />;
    }
    if (key === 'squad' && reports.length) return <TeamReportSquad team={teamWithCoach} reports={reports} tr={tr} />;
    if (loading) return (
      <View style={styles.center}>
        <ActionSpinner color={JADE} size={28} />
        <Text style={styles.status}>{tr ? 'Seçilen maçlar analiz ediliyor…' : 'Analyzing selected matches…'}</Text>
      </View>
    );
    if (error) return <Text style={styles.status}>{error}</Text>;

    switch (key) {
      case 'team-data':
        return <TeamReportTeamData team={team} matches={matches} metrics={data?.teamMetrics ?? {}} tr={tr}
          active={section.key === key} free={free} rewarded={reward.isUnlocked('opponentData')}
          canWatchAd={reward.available} reportId={data?.reportId} onOpenPlans={onOpenPlans} />;
      case 'player-data':
        return <TeamReportPlayerData team={team} reports={reports} tr={tr} />;
      case 'momentum':
        return <TeamReportMomentum team={team} reports={reports} tr={tr} />;
      case 'score-flow':
        return <TeamReportScoreFlow profile={data?.scoreFlowProfile} tr={tr} />;
      case 'squad':
        return <TeamReportSquad team={teamWithCoach} reports={reports} tr={tr} />;
      case 'perspectives':
        return <TeamReportSquad team={teamWithCoach} reports={reports} tr={tr} playersPage
          perspectives={data?.playerPerspectives ?? {}}
          onOpenLockedPlayerPlans={free && !reward.isUnlocked('thirdSquadPlayer') ? onOpenPlans : undefined} />;
      default:
        return <Text style={styles.status}>{tr ? 'Bu bölüm için maç verisi bulunamadı.' : 'No match data is available for this section.'}</Text>;
    }
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <ReportRewardProvider reward={reward} onOpenPlans={onOpenPlans}>
        <View style={[styles.backdrop, { paddingTop: Math.max(8, insets.top), paddingBottom: Math.max(8, insets.bottom) }]}>
          <View style={styles.report} testID="team-report-workspace" accessibilityViewIsModal>
            <View style={styles.header}>
              <TeamReportIdentity team={team} reportTitle={tr ? 'Takım Analiz Raporu' : 'Team Analysis Report'} />
              <Pressable testID="team-report-close" onPress={onClose} accessibilityRole="button"
                accessibilityLabel={tr ? 'Kapat' : 'Close'} style={({ pressed }) => [styles.navigationButton, pressed && styles.pressed]}>
                <X size={21} color={MUTED} />
              </Pressable>
            </View>

            <View style={styles.tabRail} onLayout={event => setTabRailWidth(event.nativeEvent.layout.width)}>
              <ScrollView horizontal ref={tabs} showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tabs} accessibilityRole="tablist">
                {sections.map((item, index) => (
                  <Pressable key={item.key} testID={`team-report-tab-${item.key}`} accessibilityRole="tab"
                    accessibilityState={{ selected: index === page }} onPress={() => go(index)}
                    onLayout={event => { tabOffsets.current[item.key] = event.nativeEvent.layout; }}
                    style={({ pressed }) => [styles.tab, index === page && styles.selectedTab, pressed && styles.pressed]}>
                    <Text style={[styles.tabLabel, index === page && styles.selectedLabel]}>{item[locale]}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            <View style={styles.pager} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
              {width > 0 && (
                <FlatList key={width} ref={pager} horizontal pagingEnabled data={sections} keyExtractor={item => item.key}
                  initialScrollIndex={page} showsHorizontalScrollIndicator={false}
                  getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
                  onMomentumScrollEnd={event => setPage(Math.max(0, Math.min(lastPage, Math.round(event.nativeEvent.contentOffset.x / width))))}
                  renderItem={({ item, index }) => (
                    <ScrollView testID={`team-report-page-${item.key}`} style={{ width }}
                      contentContainerStyle={[styles.content, (item.key === 'team' || item.key === 'perspectives' || item.key === 'score-flow') && styles.fillPage]}
                      accessibilityElementsHidden={index !== page} importantForAccessibility={index === page ? 'auto' : 'no-hide-descendants'}>
                      {renderPage(item.key)}
                    </ScrollView>
                  )}
                />
              )}
            </View>

            <View style={styles.footer}>
              <Pressable testID="team-report-prev" disabled={page === 0} onPress={() => go(page - 1)} accessibilityRole="button"
                accessibilityLabel={tr ? 'Önceki bölüm' : 'Previous section'}
                style={[styles.navigationButton, page === 0 && styles.disabled]}><ChevronLeft size={19} color={MUTED} /></Pressable>
              <Text style={styles.footerLabel} numberOfLines={1}>{section[locale]}</Text>
              <Pressable testID="team-report-next" disabled={page === lastPage} onPress={() => go(page + 1)} accessibilityRole="button"
                accessibilityLabel={tr ? 'Sonraki bölüm' : 'Next section'}
                style={[styles.navigationButton, page === lastPage && styles.disabled]}><ChevronRight size={19} color={MUTED} /></Pressable>
            </View>
          </View>
        </View>
      </ReportRewardProvider>
    </Modal>
  );
}

const getModuleTheme = createThemedStyles(({ BG, JADE, LINE, MUTED, RAIL, SELECTED, TEXT }: ThemeColors) => ({
  JADE, MUTED,
  styles: StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,.60)', alignItems: 'center', paddingHorizontal: 8 },
    report: { flex: 1, minHeight: 0, width: '100%', maxWidth: 680, backgroundColor: BG, borderWidth: 1, borderColor: LINE },
    header: { minHeight: 62, paddingLeft: 12, paddingRight: 4, paddingVertical: 8, flexDirection: 'row',
      alignItems: 'center', gap: 8, borderBottomWidth: 1, borderColor: LINE, backgroundColor: RAIL },
    navigationButton: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    pressed: { opacity: 0.75 },
    disabled: { opacity: 0.35 },
    tabRail: { backgroundColor: RAIL, borderBottomWidth: 1, borderColor: LINE },
    tabs: { paddingHorizontal: 8, alignItems: 'stretch' },
    tab: { justifyContent: 'center', minHeight: 46, paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 2, borderColor: 'transparent' },
    selectedTab: { borderColor: JADE, backgroundColor: SELECTED },
    tabLabel: { color: MUTED, fontSize: 12, fontWeight: '600' },
    selectedLabel: { color: JADE },
    pager: { flex: 1, minHeight: 0 },
    content: { padding: 12, paddingBottom: 16 },
    fillPage: { flexGrow: 1 },
    center: { alignItems: 'center', padding: 24, gap: 12 },
    status: { color: TEXT, fontSize: 13, lineHeight: 19 },
    footer: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4,
      borderTopWidth: 1, borderColor: LINE, backgroundColor: RAIL },
    footerLabel: { flex: 1, color: MUTED, fontSize: 12, textAlign: 'center' },
  }),
}));
