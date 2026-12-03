import { formatMatchScore } from '@/services/matchPool';
import { cleanImageUrl, sportmonksTeamImage } from '@/utils/sportmonksImages';
import PortfolioSelectionField from '@/components/PortfolioSelectionField';
import InlineBannerSlot from '@/ads/InlineBannerSlot';
import BannerAdFreePrompt from '@/components/BannerAdFreePrompt';
import { readAnalysisTeam,writeAnalysisTeam } from '@/services/teamAnalysisCache';
import { getTeamCard,getTeamSelectorOptions } from '@/services/teamPool';
import { ContractDateFilter } from '@/components/ContractFilters';
import { useWorkspaceActionAd } from '@/ads/useWorkspaceActionAd';
import TeamAnalysisReportModal from "@/components/TeamAnalysisReportModal";
import TeamProfileCard from "@/components/TeamProfileCard";
import { TutorialPageGuide, useTutorial } from "@/components/Tutorial";
import WorkspaceSourceActions from '@/components/WorkspaceSourceActions';
import { useTeamAnalysisSession } from '@/context/TeamAnalysisContext';
import { getMe,matchPoolRequest,type Plan } from "@/services/api";
import {
EMPTY_PLAYED_FILTERS,
getTeamMatches,
MAX_ANALYSIS_MATCHES,
playedDateBounds,
PlayedFilters,
PlayedMatch,
playedMatchPasses,
toggleAnalysisMatch,
} from "@/services/teamAnalysis";
import { Team } from "@/services/teamPool";
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { useFocusEffect,useIsFocused,useNavigation,useRoute } from "@react-navigation/native";
import {
Check,
ChevronDown,
Shield,
ShieldCheck,
} from "lucide-react-native";
import React,{ useCallback,useEffect,useRef,useState } from "react";
import { useTranslation } from "react-i18next";
import {
ActivityIndicator,
Alert,
Image,
Pressable,
ScrollView,
StyleSheet,
Text,
useWindowDimensions,
View,
} from "react-native";

import { normalizeSearchText } from "@/utils/searchSuggestions";

function MatchTeamCrest({ uri }: { uri?: string }) {
  const { s } = useThemedStyles(getModuleTheme);
  const [failed, setFailed] = useState<string>();
  if (!uri || failed === uri) return null;
  return <Image accessible={false} source={{ uri }} resizeMode="contain" style={s.crest} onError={() => setFailed(uri)} />;
}

function Frame({
  title,
  action,
  children,
  flush = false,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  flush?: boolean;
}) {
  const themed = useThemedStyles(getModuleTheme);
  const { s, FRAME_HEADING } = themed;

  return (
    <View style={[s.frame, flush && s.flushFrame]}>
      <View style={[FRAME_HEADING, flush ? s.flushHeading : s.frameHeading]}>
        <Text style={s.sectionTitle}>{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}
export default function TeamAnalysisScreen() {
  const themed = useThemedStyles(getModuleTheme);
  const { TEXT, ACCENT, DANGER, s, BG, MUTED } = themed;

  const ads = useWorkspaceActionAd();
  const isFocused = useIsFocused();
  const tutorial = useTutorial();
  const [isFree, setIsFree] = useState(false);
  const [bannerPrompt, setBannerPrompt] = useState(false);
  const { i18n } = useTranslation(),
    tr = i18n.language.startsWith("tr"),
    nav = useNavigation<any>(),
    route = useRoute<any>();
  const {team: sessionTeam,setTeam: setSessionTeam} = useTeamAnalysisSession();
  const incomingTeam = route.params?.team as Team | undefined;
  const team = sessionTeam;
  const sessionTeamRef=useRef(sessionTeam);sessionTeamRef.current=sessionTeam;
  const cacheOwner=useRef<number|null>(null);
  const handledTeam=useRef<Team|undefined>(undefined);
  const [teamLoading,setTeamLoading]=useState(true);
  const [teamError,setTeamError]=useState(false);
  const [teamRetry,setTeamRetry]=useState(0);
  const pageScroll = useRef<ScrollView>(null);
  const { height } = useWindowDimensions();
  const reportRequest = useRef(0);
  const reportKey = useRef("");
  const [report, setReport] = useState<any>(null);
  const [plan,setPlan]=useState<Plan>('Free');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reportMatches, setReportMatches] = useState<PlayedMatch[]>([]);
  useFocusEffect(useCallback(()=>{
    let active=true;
    setTeamLoading(true);setTeamError(false);
    void(async()=>{
      try{
        const profile=await getMe();
        if(!active)return;
        setIsFree(profile.plan === "Free");
        setPlan(profile.plan==='No Ads Monthly'||profile.plan==='Pro Monthly'||profile.plan==='Pro Yearly'?profile.plan:'Free');
        const sameOwner=cacheOwner.current===profile.id;
        if(!sameOwner)setSessionTeam(undefined);
        cacheOwner.current=profile.id;
        const incoming=incomingTeam!==handledTeam.current?incomingTeam:undefined;
        let selected=incoming ?? (sameOwner?sessionTeamRef.current:undefined) ?? await readAnalysisTeam(profile.id);
        if(!active)return;
        if(!selected){
          const options=await getTeamSelectorOptions();
          const barcelona=options.teams.find(option=>normalizeSearchText(option.name).replace(/^fc\s+/,'')==='barcelona');
          if(!barcelona)throw new Error('Default team unavailable');
          selected=await getTeamCard(barcelona.id);
        }
        if(!active)return;
        if(incoming)handledTeam.current=incoming;
        setSessionTeam(selected);
        void writeAnalysisTeam(profile.id,selected);
      }catch{if(active)setTeamError(true);}
      finally{if(active)setTeamLoading(false);}
    })();
    return () => {
      active = false;
      setIsFree(false);
      setBannerPrompt(false);
    };
  },[incomingTeam,setSessionTeam,teamRetry]));
  const [matches, setMatches] = useState<PlayedMatch[]>([]),
    [ids, setIds] = useState<number[]>([]),
    [filters, setFilters] = useState<PlayedFilters>(EMPTY_PLAYED_FILTERS),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  const [datesOpen, setDatesOpen] = useState(false);
  useEffect(() => {
    let active = true;
    setDatesOpen(false);
    setMatches([]);
    setIds([]);
    setError("");
    setFilters(EMPTY_PLAYED_FILTERS);
    setLoading(false);
    if (!team) return;
    setLoading(true);
    getTeamMatches(team)
      .then((rows) => {
        if (!active) return;
        const current = rows.filter((m) => m.thisSeason);
        setMatches(current);
        setIds(current.slice(0, MAX_ANALYSIS_MATCHES).map((m) => m.fixtureId));
        const bounds = playedDateBounds(current);
        setFilters({
          ...EMPTY_PLAYED_FILTERS,
          startDate: bounds.minimum,
          endDate: bounds.maximum,
        });
      })
      .catch(
        (e) => active && setError(e instanceof Error ? e.message : String(e)),
      )
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [team?.id, team?.leagueId, retry]);
  useEffect(() => {
    reportRequest.current++;
    reportKey.current = "";
    setReportOpen(false);
    setReportLoading(false);
    setReport(null);
    setReportError("");
    setReportMatches([]);
    return () => { reportRequest.current++; };
  }, [team?.id, team?.leagueId]);
  const bounds = playedDateBounds(matches),
    visible = team
      ? matches.filter((m) => playedMatchPasses(m, team, filters))
      : [],
    selected = matches.filter((m) => ids.includes(m.fixtureId));
  const toggle = (id: number) => {
    if (!ids.includes(id) && ids.length >= MAX_ANALYSIS_MATCHES) {
      Alert.alert(
        tr ? "Seçim sınırı" : "Selection limit",
        tr
          ? "En fazla 5 maç seçebilirsiniz."
          : "You can select up to 5 matches.",
      );
      return;
    }
    setIds((v) => toggleAnalysisMatch(v, id));
  };
  const opponents = [...new Set(matches.map(match =>
    match.homeTeamId === Number(team?.id) ? match.awayTeam : match.homeTeam,
  ))].filter(Boolean).sort();
  const leagues = [...new Set(matches.map(match => match.league))].filter(Boolean).sort();
  const datesChanged = filters.startDate !== bounds.minimum || filters.endDate !== bounds.maximum;
  const filtersActive = Boolean(filters.opponents.length || filters.leagues.length || filters.location || datesChanged);
  const reset = () => setFilters({ ...EMPTY_PLAYED_FILTERS, startDate: bounds.minimum, endDate: bounds.maximum });
  const date = (value: string) => new Date(`${value}T12:00:00`);
  const formatDate = (value: string) => {
    const day = value.slice(0, 10);
    const localDate = date(day);
    return Number.isNaN(localDate.getTime()) ? day : localDate.toLocaleDateString(tr ? 'tr-TR' : 'en-GB', {
      day: 'numeric', month: 'short', year: 'numeric',
    });
  };
  const scoreColor = (match: PlayedMatch) => {
    const { homeScore, awayScore } = match;
    if (homeScore == null || awayScore == null || homeScore === awayScore) return TEXT;
    const teamWon = match.homeTeamId === Number(team?.id) ? homeScore > awayScore : awayScore > homeScore;
    return teamWon ? ACCENT : DANGER;
  };
  const matchScore = (match: PlayedMatch) => {
    const score = formatMatchScore(match.homeScore, match.awayScore);
    return score ? <Text style={[s.score, { color: scoreColor(match) }]}>{score}</Text> : <View style={s.emptyScore} />;
  };
  const matchDetails = (match: PlayedMatch, showCountry: boolean) => (
    <View style={s.matchDetails}>
      {[
        { side: 'home', id: match.homeTeamId, name: match.homeTeam },
        { side: 'away', id: match.awayTeamId, name: match.awayTeam },
      ].map(({ side, id, name }) => {
        const isTeam = id ? id === Number(team?.id) : name === team?.name;
        const uri = (isTeam ? cleanImageUrl(team?.logoUrl) : undefined) ?? sportmonksTeamImage(id);
        return (
          <View key={side} style={s.matchTeam}>
            <MatchTeamCrest uri={uri} />
            <Text style={[s.matchName, isTeam && s.highlight]}>{name}</Text>
          </View>
        );
      })}
      <Text style={s.matchMeta}>
        {[match.league, showCountry && match.country, formatDate(match.startingAt)].filter(Boolean).join(' · ')}
      </Text>
    </View>
  );
  const showBanner = isFocused && isFree && !tutorial.active && !!team;
  return (
    <ScrollView
      ref={pageScroll}
      style={{ flex: 1, backgroundColor: BG }}
      contentContainerStyle={s.page}
    >
      {ads.fallback}
      <Frame title={team ? (tr ? "Takım Kartı" : "Team Card") : (tr ? "Takım Analiz Merkezi" : "Team Analysis Center")}>
        {teamLoading && !team ? <ActivityIndicator color={ACCENT} style={{padding:20}}/> : teamError && !team ? <View style={{gap:12}}><Text style={{color:DANGER}}>{tr?'Takım yüklenemedi.':'Could not load team.'}</Text><Pressable onPress={()=>setTeamRetry(value=>value+1)}><Text style={{color:ACCENT}}>{tr?'Tekrar Dene':'Retry'}</Text></Pressable></View> : team ? (
          <TeamProfileCard portfolio team={team} tr={tr} />
        ) : (
          <View style={{gap: 16}}>
            <Text style={{color: MUTED, fontSize: 14, lineHeight: 21}}>
              {tr
                ? 'Takım Havuzu veya Takım Portföyü’nden bir takım seç ve kartındaki “Analiz” butonuyla buraya ekle. Ardından maçlarını seçerek takımın performansını incele.'
                : 'Choose a team from Team Pool or Team Portfolio and use Analyze on its card to add it here. Then select matches to explore the team’s performance.'}
            </Text>
            <WorkspaceSourceActions plain sources={[
              {label: tr ? 'Takım Havuzu' : 'Team Pool', Icon: Shield, onPress: () => nav.navigate('TeamPool')},
              {label: tr ? 'Takım Portföyü' : 'Team Portfolio', Icon: ShieldCheck, onPress: () => nav.navigate('TeamPortfolio')},
            ]}/>
          </View>
        )}
      </Frame>
      <TutorialPageGuide page="teamAnalysis" frame={0} onShow={y => pageScroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true })} />
      {showBanner && <InlineBannerSlot canLoad tr={tr} onClose={() => setBannerPrompt(true)} />}
      <BannerAdFreePrompt visible={showBanner && bannerPrompt} tr={tr} onClose={() => setBannerPrompt(false)} />
      {!team && <TutorialPageGuide page="teamAnalysis" frame={1} onShow={y => pageScroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true })} />}
      {team && (
        <>
          <Frame
            title={tr ? "Maç Filtreleri" : "Match Filters"}
            action={filtersActive && <Pressable testID="team-analysis-reset-filters" accessibilityRole="button"
              onPress={reset} style={s.quietButton}>
              <Text style={s.quietText}>{tr ? 'Filtreleri temizle' : 'Clear filters'}</Text>
            </Pressable>}
          >
            <View style={s.filterFields}>
              <PortfolioSelectionField testID="team-analysis-opponents" label={tr ? 'Rakip' : 'Opponent'}
                placeholder={tr ? 'Tüm rakipler' : 'All opponents'} options={opponents} value={filters.opponents}
                onChange={value => setFilters(current => ({ ...current, opponents: value }))} />
              <PortfolioSelectionField testID="team-analysis-leagues" label={tr ? 'Lig' : 'League'}
                placeholder={tr ? 'Tüm ligler' : 'All leagues'} options={leagues} value={filters.leagues}
                onChange={value => setFilters(current => ({ ...current, leagues: value }))} />
            </View>
            <Text style={s.label}>
              {tr ? "İç Saha / Deplasman" : "Home / Away"}
            </Text>
            <View style={s.switch}>
              {["", "home", "away"].map((v, i) => (
                <Pressable
                  key={v}
                  testID={`team-analysis-location-${v || 'all'}`}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: filters.location === v }}
                  style={[s.switchOption, filters.location === v && s.active]}
                  onPress={() => setFilters((f) => ({ ...f, location: v }))}
                >
                  <Text
                    style={[
                      s.quietText,
                      filters.location === v && { color: ACCENT },
                    ]}
                  >
                    {
                      (tr
                        ? ["Tümü", "İç Saha", "Deplasman"]
                        : ["All", "Home", "Away"])[i]
                    }
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable testID="team-analysis-date-range" accessibilityRole="button"
              accessibilityState={{ expanded: datesOpen, disabled: !bounds.minimum }}
              disabled={!bounds.minimum} onPress={() => setDatesOpen(open => !open)}
              style={[s.quietButton, s.dateToggle, !bounds.minimum && s.disabled]}>
              <View style={s.dateHeading}>
                <Text style={s.quietText}>{tr ? 'Tarih aralığı' : 'Date range'}</Text>
                {datesChanged && <Text style={s.matchMeta}>{[filters.startDate, filters.endDate].filter(Boolean).map(formatDate).join(' – ')}</Text>}
              </View>
              <ChevronDown size={15} color={MUTED} style={datesOpen && { transform: [{ rotate: '180deg' }] }} />
            </Pressable>
            {datesOpen && <View style={s.fields}>
              {(["startDate", "endDate"] as const).map((key) => (
                <View style={s.field} key={key}>
                  <ContractDateFilter showClear={false}
                    label={key === 'startDate' ? (tr ? 'Başlangıç Tarihi' : 'Start Date') : (tr ? 'Bitiş Tarihi' : 'End Date')}
                    testID={`team-analysis-${key}`} value={filters[key]} hint={null}
                    onChange={value => setFilters(current => ({...current,[key]:value}))}
                    minimumDate={bounds.minimum ? date(bounds.minimum) : undefined}
                    maximumDate={bounds.maximum ? date(bounds.maximum) : undefined}
                    initialDate={bounds.maximum ? date(bounds.maximum) : undefined}
                  />
                </View>
              ))}
            </View>}
          </Frame>
          <Frame
            flush
            title={tr ? "Oynanan Maçlar" : "Played Matches"}
            action={!loading && !error && <Text style={s.matchMeta}>{visible.length} {tr ? 'maç' : 'matches'}</Text>}
          >
            {loading ? (
              <View style={s.listStatus}><ActivityIndicator color={ACCENT} /><Text style={s.matchMeta}>{tr ? 'Maçlar yükleniyor…' : 'Loading matches…'}</Text></View>
            ) : error ? (
              <View style={[s.listStatus, s.retryStatus]}>
                <Text style={s.error}>{error}</Text>
                <Pressable accessibilityRole="button" onPress={() => setRetry(n => n + 1)} style={s.quietButton}>
                  <Text style={s.highlight}>{tr ? 'Yeniden dene' : 'Retry'}</Text>
                </Pressable>
              </View>
            ) : visible.length ? (
              <>
                <View style={s.matchColumns}>
                  <Text style={[s.matchMeta, s.matchColumnTitle]}>{tr ? 'Maç' : 'Match'}</Text>
                  <Text style={s.matchMeta}>{tr ? 'Skor' : 'Score'}</Text>
                </View>
                <ScrollView nestedScrollEnabled style={{ maxHeight: Math.min(480, height * 0.45) }}>
                  {visible.map(match => {
                    const checked = ids.includes(match.fixtureId);
                    return (
                      <Pressable
                        key={match.fixtureId}
                        testID={`team-played-${match.fixtureId}`}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked }}
                        onPress={() => toggle(match.fixtureId)}
                        style={({ pressed }) => [s.matchRow, checked && s.checkedRow, pressed && s.pressed]}
                      >
                        <View style={[s.check, checked && s.checked]}>
                          {checked && <Check size={13} color={ACCENT} strokeWidth={2.4} />}
                        </View>
                        {matchDetails(match, true)}
                        {matchScore(match)}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </>
            ) : (
              <Text style={s.empty}>
                {tr ? "Filtrelere uyan tamamlanmış maç bulunamadı." : "No completed matches match these filters."}
              </Text>
            )}
          </Frame>
          <TutorialPageGuide page="teamAnalysis" frame={1} onShow={y => pageScroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true })} />
          <Frame
            flush
            title={tr ? "Seçilen Maçlar" : "Selected Matches"}
            action={<Text style={s.green}>{selected.length} / {MAX_ANALYSIS_MATCHES}</Text>}
          >
            {selected.map(match => (
              <View key={match.fixtureId} style={s.matchRow}>
                {matchDetails(match, false)}
                {matchScore(match)}
                <Pressable
                  testID={`team-analysis-remove-${match.fixtureId}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${tr ? 'Maçı analizden çıkar' : 'Remove match from analysis'} · ${match.homeTeam} – ${match.awayTeam}`}
                  onPress={() => setIds(current => current.filter(id => id !== match.fixtureId))}
                  style={({ pressed }) => [s.removeMatch, pressed && s.pressed]}
                >
                  <Text style={s.removeMatchText}>{tr ? 'Çıkar' : 'Remove'}</Text>
                </Pressable>
              </View>
            ))}
            {!selected.length && (
              <Text style={s.empty}>
                {tr
                  ? "Analiz için Oynanan Maçlar bölümünden maç seçin."
                  : "Select matches from Played Matches for analysis."}
              </Text>
            )}
            <View style={s.reportFooter}>
              <Pressable
                accessibilityRole="button"
                disabled={!selected.length || loading || ads.busy || !team.leagueId}
                onPress={async () => {
                  if (!team.leagueId || !selected.length) return;
                  try {
                    await ads.run('teamAnalysisReport', async () => {
                      const fixtureIds = selected.map(match => match.fixtureId);
                      const key = `${team.id}:${team.leagueId}:${[...fixtureIds].sort((a, b) => a - b).join(',')}:${tr}`;
                      if (reportKey.current === key && (reportLoading || (report && !reportError))) {
                        setReportOpen(true);
                        return;
                      }
                      const request = ++reportRequest.current;
                      reportKey.current = key;
                      setReportMatches(selected);
                      setReport(null);
                      setReportError('');
                      setReportOpen(true);
                      setReportLoading(true);
                      try {
                        const base = await matchPoolRequest('/team-analysis/report-data', {
                          team,
                          teamId: Number(team.id),
                          leagueId: team.leagueId,
                          fixtureIds,
                        });
                        if (reportRequest.current === request) setReport(base);
                      } catch (error) {
                        if (reportRequest.current === request) setReportError(error instanceof Error ? error.message : String(error));
                      } finally {
                        if (reportRequest.current === request) setReportLoading(false);
                      }
                    });
                  } catch (error) {
                    Alert.alert(tr ? 'Rapor hatası' : 'Report error', String(error));
                  }
                }}
                style={[s.button, (!selected.length || loading || ads.busy || !team.leagueId) && s.disabled]}
              >
                <Text style={s.green}>
                  {ads.busy ? (tr ? 'Hazırlanıyor…' : 'Preparing…') : (tr ? 'Rapor Oluştur' : 'Create Report')}
                </Text>
              </Pressable>
            </View>
          </Frame>
        </>
      )}
      {reportOpen && team && (
        <TeamAnalysisReportModal
          team={team}
          matches={reportMatches}
          data={report}
          loading={reportLoading}
          error={reportError}
          tr={tr}
          plan={plan}
          onOpenPlans={() => {
            setReportOpen(false);
            requestAnimationFrame(() => nav.navigate('Profile', { screen: 'ManagePlan' }));
          }}
          onClose={() => setReportOpen(false)}
        />
      )}
    </ScrollView>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const { JADE: ACCENT, BG, CARD, CONTROL_LINE, DANGER, LINE, MUTED, PANEL, SELECTED, TEXT, FRAME_HEADING } = colors;
  const s = StyleSheet.create({
    page: { padding: 16, gap: 16, paddingBottom: 40 },
    sectionTitle: { flex: 1, color: TEXT, fontSize: 17, fontWeight: '600' },
    frame: { backgroundColor: PANEL, borderWidth: 1, borderColor: LINE, padding: 16 },
    frameHeading: { marginBottom: 16 },
    flushFrame: { padding: 0 },
    flushHeading: { paddingHorizontal: 14, minHeight: 50 },
    filterFields: { flexDirection: 'row', gap: 8, marginBottom: 12 },
    fields: { flexDirection: 'row', gap: 10, marginTop: 10 },
    field: { flex: 1, minWidth: 0 },
    label: { color: MUTED, fontSize: 12, fontWeight: '600', marginBottom: 5 },
    switch: { flexDirection: 'row', borderWidth: 1, borderColor: LINE, padding: 4 },
    switchOption: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
    active: { backgroundColor: SELECTED },
    quietButton: { minHeight: 44, borderWidth: 1, borderColor: CONTROL_LINE, paddingHorizontal: 9, paddingVertical: 4, justifyContent: 'center', backgroundColor: CARD },
    quietText: { color: MUTED, fontSize: 12, fontWeight: '600' },
    removeMatch: { minWidth: 44, minHeight: 44, paddingHorizontal: 3, justifyContent: 'center', alignItems: 'center' },
    removeMatchText: { color: MUTED, fontSize: 11, fontWeight: '600' },
    dateToggle: { marginTop: 10, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8 },
    dateHeading: { flexShrink: 1, gap: 3 },
    disabled: { opacity: 0.45 },
    matchColumns: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, paddingHorizontal: 14, borderTopWidth: 1, borderColor: LINE, backgroundColor: colors.TABLE_HEADER },
    matchColumnTitle: { marginLeft: 28 },
    matchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingHorizontal: 14, paddingVertical: 9, borderTopWidth: 1, borderColor: LINE },
    checkedRow: { backgroundColor: SELECTED },
    pressed: { opacity: 0.72 },
    check: { width: 18, height: 18, borderWidth: 1, borderColor: CONTROL_LINE, alignItems: 'center', justifyContent: 'center', backgroundColor: CARD },
    checked: { borderColor: ACCENT },
    matchDetails: { flex: 1, minWidth: 0, gap: 3 },
    matchTeam: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    crest: { width: 16, height: 16 },
    matchName: { flexShrink: 1, color: TEXT, fontSize: 13, fontWeight: '600' },
    matchMeta: { color: MUTED, fontSize: 11, fontVariant: ['tabular-nums'] },
    highlight: { color: ACCENT },
    emptyScore: { width: 48 },
    score: { minWidth: 48, textAlign: 'center', paddingHorizontal: 5, paddingVertical: 5, backgroundColor: CARD, borderWidth: 1, borderColor: LINE, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
    listStatus: { borderTopWidth: 1, borderColor: LINE, minHeight: 56, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
    retryStatus: { flexWrap: 'wrap' },
    error: { color: DANGER, flexGrow: 1, flexShrink: 1, fontSize: 13 },
    empty: { color: MUTED, padding: 16, borderTopWidth: 1, borderColor: LINE, fontSize: 13 },
    reportFooter: { backgroundColor: CARD, borderTopWidth: 1, borderColor: LINE, padding: 12 },
    button: { borderWidth: 1, borderColor: ACCENT, backgroundColor: SELECTED, minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center' },
    green: { color: ACCENT, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  });
  return { ACCENT, BG, DANGER, MUTED, TEXT, FRAME_HEADING, s };
});
