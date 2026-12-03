import { normalizeSearchText } from '@/utils/searchSuggestions';
import InlineBannerSlot from '@/ads/InlineBannerSlot';
import BannerAdFreePrompt from '@/components/BannerAdFreePrompt';
import { recordRecentSearch } from '@/services/recentSearches';
import { readLastTeam, writeLastTeam } from '@/services/teamPoolCache';
import { type TeamFixtureOptions } from '@/services/matchPool';
import { getTeamCard, getTeamSelectorOptions } from '@/services/teamPool';
import PortfolioFilters from '@/components/PortfolioFilters';
import PortfolioSelectionField from '@/components/PortfolioSelectionField';
import { useWorkspaceActionAd } from '@/ads/useWorkspaceActionAd';
import PlanDiscoveryNudge from "@/components/PlanDiscoveryNudge";
import TeamProfileCard from "@/components/TeamProfileCard";
import { TutorialPageGuide, useTutorial } from "@/components/Tutorial";
import { getFavoriteTeams,saveFavoriteTeam } from '@/services/teamPortfolio';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { useFocusEffect,useIsFocused,useNavigation } from "@react-navigation/native";
import React,{ useEffect,useRef,useState } from "react";
import { useTranslation } from "react-i18next";
import {
ActivityIndicator,
Alert,
Pressable,
ScrollView,
StyleSheet,
Text,
View
} from "react-native";

import {
incrementTeamCardPlanNudgeCount,
shouldShowTeamCardPlanNudge,
} from "@/ads/adGating";
import { getMe,type Plan } from "@/services/api";
import {
Team,
} from "@/services/teamPool";
export default function TeamPoolScreen() {
  const themed = useThemedStyles(getModuleTheme);
  const { BG, s, DANGER, ACCENT } = themed;

  const { i18n } = useTranslation();
  const tr = i18n.language.startsWith("tr");
  const nav = useNavigation<any>();
  const ads = useWorkspaceActionAd();
  const isFocused = useIsFocused();
  const tutorial = useTutorial();
  const [options, setOptions] = useState<TeamFixtureOptions>({leagues:[],teams:[]});
  const [leagueId, setLeagueId] = useState<number>();
  const [teamId, setTeamId] = useState<number>();
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [optionsError, setOptionsError] = useState('');
  const [savedTeams, setSavedTeams] = useState<Set<string>>(new Set());
  const [savingTeam, setSavingTeam] = useState('');
  const saveLock = useRef(false);
  const saveMounted = useRef(true);
  useEffect(() => {saveMounted.current = true; return () => {saveMounted.current = false;};}, []);
  useFocusEffect(React.useCallback(() => {
    let alive = true;
    getFavoriteTeams().then(favorites => {if (alive) setSavedTeams(new Set(favorites.map(row => row.team.id)));}).catch(() => {});
    return () => {alive = false;};
  }, []));
  async function saveTeam(team: Team) {
    if (saveLock.current || savedTeams.has(team.id)) return;
    saveLock.current = true; setSavingTeam(team.id);
    try {await ads.run('saveTeam', async () => {await saveFavoriteTeam(team); if (saveMounted.current) setSavedTeams(current => new Set([...current, team.id]));});}
    catch (error) {if (saveMounted.current) Alert.alert(tr ? 'Takım kaydedilemedi' : 'Could not save team', error instanceof Error ? error.message : String(error));}
    finally {saveLock.current = false; if (saveMounted.current) setSavingTeam('');}
  }
  const [rows, setRows] = useState<Team[]>([]),
    [selectedId, setSelectedId] = useState(""),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [plan, setPlan] = useState<Plan>("Free");
  const [planResolved, setPlanResolved] = useState(false);
  const [showPlanNudge, setShowPlanNudge] = useState(false);
  const [bannerPrompt, setBannerPrompt] = useState(false);
  const pageScroll = useRef<ScrollView>(null);
  const version = useRef(0);
  const userId = useRef<number | null>(null);
  const selected = rows.find((r) => r.id === selectedId) || rows[0];
  useFocusEffect(
    React.useCallback(() => {
      let active = true;
      let restoreVersion = version.current;
      getMe()
        .then(async (me) => {
          if (!active) return;
          if (userId.current !== null && userId.current !== me.id) {
            version.current++;
            setRows([]);setSelectedId('');setTeamId(undefined);setLeagueId(undefined);
            restoreVersion = version.current;
          }
          userId.current = me.id;
          const nextPlan: Plan =
            me.plan === "No Ads Monthly" || me.plan === "Pro Monthly" || me.plan === "Pro Yearly"
              ? me.plan
              : "Free";
          setPlan(nextPlan);
          setPlanResolved(true);
          if (nextPlan !== "Free") setShowPlanNudge(false);
          const cached = await readLastTeam(me.id);
          if (!active || version.current !== restoreVersion || userId.current !== me.id) return;
          if (!cached) {
            try {
              const available = await getTeamSelectorOptions();
              const madrid = available.teams.find(team => normalizeSearchText(team.name) === 'real madrid');
              if (!active || version.current !== restoreVersion || userId.current !== me.id || !madrid) return;
              const initial = await getTeamCard(madrid.id);
              if (!active || version.current !== restoreVersion || userId.current !== me.id) return;
              setRows([initial]);setSelectedId(initial.id);
              void writeLastTeam(me.id, initial);
            } catch { /* Keep team search usable if the default card cannot load. */ }
            return;
          }
          setRows([cached]);setSelectedId(cached.id);
          try {
            const fresh = await getTeamCard(Number(cached.id));
            if (!active || version.current !== restoreVersion || userId.current !== me.id) return;
            setRows([fresh]);setSelectedId(fresh.id);
            void writeLastTeam(me.id, fresh);
          } catch { /* Keep the last successful card when refresh is unavailable. */ }
        })
        .catch(() => {
          if (!active) return;
          setPlan("Free");
          setPlanResolved(false);
        });
      return () => {
        active = false;
        setPlanResolved(false);
        setBannerPrompt(false);
      };
    }, []),
  );
  useEffect(() => {
    let active=true;
    setOptionsLoading(true);setOptionsError('');
    getTeamSelectorOptions(leagueId).then(value=>{if(active)setOptions(value);})
      .catch(()=>{if(active)setOptionsError(tr?'Filtreler yüklenemedi. Yeniden deneyin.':'Could not load filters. Retry.');})
      .finally(()=>{if(active)setOptionsLoading(false);});
    return ()=>{active=false;};
  },[leagueId,retry]);
  useEffect(()=>()=>{version.current++;},[]);
  function clearCard() {
    version.current++;setLoading(false);setError('');
  }
  function clear() {
    clearCard();setTeamId(undefined);setLeagueId(undefined);setOptions(v=>({...v,teams:[]}));setRetry(v=>v+1);
  }
  async function loadTeam(id:number) {
    const request=++version.current;
    setTeamId(id);setError('');setLoading(true);
    try {
      const owner = userId.current ?? (await getMe()).id;
      if(request!==version.current)return;
      userId.current = owner;
      const team=await getTeamCard(id);
      if(request!==version.current)return;
      setRows([team]);setSelectedId(team.id);setShowPlanNudge(false);
      void writeLastTeam(owner, team).then(() => recordRecentSearch(owner, 'team'));
      if(planResolved && plan==='Free') {
        const count=await incrementTeamCardPlanNudgeCount();
        if(request===version.current)setShowPlanNudge(shouldShowTeamCardPlanNudge(count));
      }
    } catch(e) {if(request===version.current)setError(e instanceof Error?e.message:String(e));}
    finally {if(request===version.current)setLoading(false);}
  }
  const showBanner = isFocused && planResolved && plan === "Free" && !tutorial.active && !!selected;
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        ref={pageScroll}
        style={{ flex: 1, backgroundColor: BG }}
        contentContainerStyle={s.page}
        keyboardShouldPersistTaps="handled"
      >
        <PortfolioFilters active={Boolean(teamId || leagueId)} onClear={clear} footer={
          <>
            <Pressable testID="explore-team-search" accessibilityRole="button" disabled={!teamId || loading || optionsLoading}
              onPress={() => { if (teamId) void loadTeam(teamId); }}
              style={[s.searchButton, (!teamId || loading || optionsLoading) && { opacity: 0.5 }]}>
              <Text style={s.searchLabel}>{loading ? (tr ? 'Aranıyor' : 'Searching') : (tr ? 'Takım Ara' : 'Search Team')}</Text>
            </Pressable>
            {!!error && <Pressable onPress={() => { if (teamId) void loadTeam(teamId); }}><Text style={{ color: DANGER }}>{error}</Text><Text style={s.searchLabel}>{tr ? 'Yeniden dene' : 'Retry'}</Text></Pressable>}
            {optionsLoading && <ActivityIndicator color={ACCENT} />}
            {!!optionsError && <Pressable onPress={() => setRetry(v => v + 1)}><Text style={{ color: DANGER }}>{optionsError}</Text><Text style={s.searchLabel}>{tr ? 'Yeniden dene' : 'Retry'}</Text></Pressable>}
          </>
        }>
          <View style={s.twoCol}>
            <PortfolioSelectionField testID="explore-team-team" label={tr ? 'Takım' : 'Team'}
              placeholder={tr ? 'Takım seç' : 'Select team'} options={options.teams.map(team => ({ key: String(team.id), name: team.name }))}
              single disabled={optionsLoading} value={teamId ? [String(teamId)] : []}
              onChange={([key]) => { clearCard(); setTeamId(key ? Number(key) : undefined); }} />
            <PortfolioSelectionField testID="explore-team-league" label={tr ? 'Lig' : 'League'}
              placeholder={tr ? 'Lig seç' : 'Select league'}
              options={options.leagues.map(league => ({ key: String(league.id), name: `${league.country || '—'} | ${league.name}` }))}
              single disabled={optionsLoading} value={leagueId ? [String(leagueId)] : []}
              onChange={([key]) => { clearCard(); setTeamId(undefined); setLeagueId(key ? Number(key) : undefined); setOptions(current => ({ ...current, teams: [] })); }} />
          </View>
        </PortfolioFilters>
        <TutorialPageGuide page="teamPool" frame={0} onShow={y => pageScroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true })} />
        {showBanner && <InlineBannerSlot canLoad tr={tr} onClose={() => setBannerPrompt(true)} />}
        <TutorialPageGuide page="teamPool" frame={1} onShow={y=>pageScroll.current?.scrollTo({y:Math.max(0,y-12),animated:true})}/>
        <View style={s.frame}>
          <Text style={s.sectionTitle}>{tr ? "Takım Kartı" : "Team Card"}</Text>
          {selected ? (
            <>
              <TeamProfileCard
                portfolio
                team={selected}
                tr={tr}
                onSave={() => void saveTeam(selected)}
                saved={savedTeams.has(selected.id)}
                saving={savingTeam === selected.id}
                onFixtures={() => nav.navigate("MatchPool", {fixtureTeam:selected,fixtureRequest:Date.now()})}
                onAnalyze={() => nav.navigate("TeamAnalysis", { team: selected })}
              />
              {showPlanNudge && plan === "Free" ? (
                <PlanDiscoveryNudge
                  onClose={() => setShowPlanNudge(false)}
                  onOpenPlans={() => nav.navigate("ManagePlan")}
                />
              ) : null}
            </>
          ) : loading ? <ActivityIndicator color={ACCENT} style={{padding:24}}/> : (
            <Text style={s.empty}>
              {tr
                ? "Bir takım seçip Takım Ara düğmesine basın."
                : "Select a team and press Search Team to view its card."}
            </Text>
          )}
        </View>
      </ScrollView>
      <BannerAdFreePrompt visible={showBanner && bannerPrompt} tr={tr} onClose={() => setBannerPrompt(false)} />
      {ads.fallback}
    </View>
  );
}


const getModuleTheme = createThemedStyles(({ ACCENT, BG, DANGER, JADE, LINE, MUTED, PANEL, SELECTED, TEXT }: ThemeColors) => ({
  ACCENT, BG, DANGER,
  s: StyleSheet.create({
    searchButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: LINE, backgroundColor: SELECTED },
    searchLabel: { color: JADE, fontSize: 14, fontWeight: '600' },
    sectionTitle: { color: TEXT, fontSize: 17, fontWeight: '600', marginBottom: 12 },
    page: { padding: 16, gap: 16, paddingBottom: 40 },
    frame: { padding: 16, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    twoCol: { flexDirection: 'row', gap: 8 },
    empty: { color: MUTED, textAlign: 'center', fontSize: 13, paddingVertical: 32, paddingHorizontal: 12 },
  }),
}));
