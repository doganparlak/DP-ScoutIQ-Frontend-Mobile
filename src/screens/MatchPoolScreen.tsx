import MatchCrest from '@/components/MatchCrest';
import { sportmonksLeagueImage, sportmonksTeamImage } from '@/utils/sportmonksImages';
import { tableCellValue } from '@/utils/tableCellValue';
import InlineBannerSlot from '@/ads/InlineBannerSlot';
import BannerAdFreePrompt from '@/components/BannerAdFreePrompt';
import PreMatchReportModal from '@/components/PreMatchReportModal';
import PostMatchReportModal from '@/components/PostMatchReportModal';
import DailyFixtureBrowser from '@/components/DailyFixtureBrowser';
import { recordRecentSearch } from '@/services/recentSearches';
import type { MainTabsParamList } from '@/types';
import type { RouteProp } from '@react-navigation/native';
import { readFixtureSearch, writeFixtureSearch, type CachedFixtureSearch } from '@/services/matchPoolCache';
import { getTeamFixtureOptions, searchTeamFixtures, type TeamFixtureOptions } from '@/services/matchPool';
import { useWorkspaceActionAd } from '@/ads/useWorkspaceActionAd';
import WorkspaceSourceActions from '@/components/WorkspaceSourceActions';
import PortfolioCardModal from "@/components/PortfolioCardModal";
import PortfolioFilters from "@/components/PortfolioFilters";
import PortfolioSelectionField from "@/components/PortfolioSelectionField";
import MatchPortfolioTable from "@/components/MatchPortfolioTable";
import MatchReportActions from "@/components/MatchReportActions";
import PlanDiscoveryNudge from "@/components/PlanDiscoveryNudge";
import TeamSuggestionsOverlay from "@/components/TeamSuggestionsOverlay";
import { TutorialPageGuide, useMatchPageGuide, useTutorial } from "@/components/Tutorial";
import { deleteSavedMatch,getMe,type Plan } from "@/services/api";
import { FavoriteMatch } from "@/services/matchPool";
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import {
normalizeSearchText as fold,
optionMatchesSearch,
} from "@/utils/searchSuggestions";
import { useFocusEffect,useIsFocused,useNavigation,useRoute } from "@react-navigation/native";
import {
CalendarSearch,
Goal,
ShieldCheck,
X,
} from "lucide-react-native";
import React,{ useEffect,useRef,useState } from "react";
import { useTranslation } from "react-i18next";
import {
ActivityIndicator,
Alert,
FlatList,
Image,
Keyboard,
Modal,
Pressable,
ScrollView,
StyleSheet,
Text,
TextInput,
useWindowDimensions,
View,
} from "react-native";

import {
incrementMatchCardPlanNudgeCount,
shouldShowMatchCardPlanNudge,
} from "@/ads/adGating";
import { getWorkspaceTableStyles as __getThemed_table } from "@/components/poolTableStyles";
import {
dateValidation,
effectiveMatchFilters,
EMPTY_MATCH_FILTERS,
fixtureDate,
MatchFilters,
MatchFixture,
MatchOptions,
matchSaveType,
matchScore,
MatchSide,
matchStateLabel,
savedMatches,
searchMatches,
} from "@/services/matchPool";
import { comparisonSourceShortLabel } from "@/utils/comparisonSourceLabel";
import { shortCountry } from "@/utils/seasonTableLabels";

function Frame({
  title,
  children,
  action,
  headingGap = 16,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  headingGap?: number;
}) {
  const themed = useThemedStyles(getModuleTheme);
  const { s, FRAME_HEADING } = themed;

  return (
    <View style={s.frame}>
      <View style={[FRAME_HEADING, { marginBottom: headingGap }]}>
        <Text style={[s.portfolioTitle, { flex: 1 }]}>{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}
function Side({ team }: { team: MatchSide }) {
  const themed = useThemedStyles(getModuleTheme);
  const {s, ACCENT} = themed;

  return (
    <View style={s.side}>
      {team.imageUrl ? (
        <Image
          source={{ uri: team.imageUrl }}
          style={s.portfolioCrest}
          resizeMode="contain"
        />
      ) : (
        <ShieldCheck size={36} color={s.portfolioMatchDate.color} />
      )}
      <Text style={[s.text, { textAlign: "center", fontWeight: "600" }]}>
        {team.name}
      </Text>
    </View>
  );
}
export default function MatchPoolScreen({
  portfolio = false,
}: {
  portfolio?: boolean;
}) {
  const themed = useThemedStyles(getModuleTheme);
  const {DANGER, s, ACCENT, BG, MUTED, table, FRAME_TITLE, TEXT} = themed;

  const { i18n } = useTranslation();
  const tr = i18n.language.startsWith("tr");
  const ads = useWorkspaceActionAd();
  const focused = useIsFocused();
  const tutorial = useTutorial();
  const [bannerPrompt, setBannerPrompt] = useState(false);
  const nav = useNavigation<any>();
  const route = useRoute<RouteProp<MainTabsParamList, 'MatchPool'>>();
  const [browseMode,setBrowseMode]=useState<'daily'|'team'>(route.params?.fixtureTeam?'team':'daily');
  useMatchPageGuide(portfolio?'matchPortfolio':browseMode==='daily'?'matchDaily':'matchTeam');
  const [dailySelection,setDailySelection]=useState<MatchFixture|null>(null);
  const [dailyReport,setDailyReport]=useState<{fixture:MatchFixture;type:'pre_match'|'post_match'}|null>(null);
  const dailyReportOpening=useRef(false);
  useEffect(()=>{if(!portfolio&&route.params?.view)setBrowseMode(route.params.view);},[portfolio,route.params?.view,route.params?.viewRequest]);
  const updateDailyFixtures=React.useCallback((fixtures:MatchFixture[])=>setDailySelection(current=>current?fixtures.find(f=>f.fixtureId===current.fixtureId)??current:null),[]);
  const { height } = useWindowDimensions();
  const [filters, setFilters] = useState<MatchFilters>(EMPTY_MATCH_FILTERS),
    [options, setOptions] = useState<MatchOptions>({
      countries: [],
      leagues: [],
      teams: [],
    });
  const [retry, setRetry] = useState(0);
  const [teamOptions, setTeamOptions] = useState<TeamFixtureOptions>({leagues: [], teams: []});
  const [leagueId, setLeagueId] = useState<number>();
  const [teamId, setTeamId] = useState<number>();
  const [searchedTeamName, setSearchedTeamName] = useState('');
  const [usingCachedFixtures, setUsingCachedFixtures] = useState(false);
  const [portfolioLeague, setPortfolioLeague] = useState('');
  const [portfolioTeamId, setPortfolioTeamId] = useState<number>();
  const [teamOptionsLoading, setTeamOptionsLoading] = useState(false);
  useEffect(() => {
    if (portfolio || browseMode!=='team') return;
    let active = true;
    setTeamOptionsLoading(true);
    setOptionsError('');
    getTeamFixtureOptions(leagueId).then(value => {
      if (active) setTeamOptions(value);
    }).catch(() => {
      if (active) setOptionsError(tr ? 'Filtreler yüklenemedi. Yeniden deneyin.' : 'Could not load filters. Retry.');
    }).finally(() => { if (active) setTeamOptionsLoading(false); });
    return () => { active = false; };
  }, [leagueId, portfolio, retry, browseMode]);
  function clearTeamResults() {
    version.current++;
    setLoading(false);
    setError('');
  }
  async function searchTeam(target?: {id:number;name:string;leagueId:number}) {
    const team = target ?? teamOptions.teams.find(t => t.id === teamId);
    const searchedId = target?.id ?? teamId;
    const seasonLeagueId = target?.leagueId ?? leagueId ?? team?.leagueId;
    if (!seasonLeagueId || !searchedId || !team || (!target && (teamOptionsLoading || loading))) return;
    const request = ++version.current;
    setLoading(true);
    setError('');
    let backup: CachedFixtureSearch | null = null;
    try {
      const owner = cacheUser.current ?? (await getMe()).id;
      if (request !== version.current) return;
      cacheUser.current = owner;
      const previous = lastSearch.current ?? await readFixtureSearch(owner);
      if (request !== version.current) return;
      if (previous?.teamId === searchedId && previous.leagueId === seasonLeagueId && previous.fixtures.length) {
        backup = previous;
      } else {
        setRows([]);
        setSelectedId(null);
        setSearchedTeamName(team.name);
        setUsingCachedFixtures(false);
      }
      const result = await searchTeamFixtures(seasonLeagueId, searchedId);
      if (request !== version.current) return;
      setRows(result.fixtures);
      setUsingCachedFixtures(result.stale === true);
      setSearchedTeamName(team.name);
      const upcoming = result.fixtures.find(f => new Date(f.startingAt.replace(' ', 'T') + (/Z$|[+-]\d\d:\d\d$/.test(f.startingAt) ? '' : 'Z')).getTime() >= Date.now());
      const matchId = upcoming?.fixtureId ?? result.fixtures[result.fixtures.length - 1]?.fixtureId ?? null;
      setSelectedId(matchId);
      const cached: CachedFixtureSearch = {teamId:searchedId, leagueId:seasonLeagueId, filterLeagueId:target?undefined:leagueId, teamName:team.name, fixtures:result.fixtures, selectedId:matchId, stale:result.stale};
      lastSearch.current = cached;
      void writeFixtureSearch(owner, cached).then(() => recordRecentSearch(owner, 'fixtures'));
    } catch (e) {
      if (request === version.current) {
        if (backup) {
          setRows(backup.fixtures);
          setSelectedId(backup.selectedId);
          setSearchedTeamName(backup.teamName);
          setUsingCachedFixtures(true);
        } else {
          setError(e instanceof Error ? e.message : String(e));
        }
      }
    } finally { if (request === version.current) setLoading(false); }
  }
  const [rows, setRows] = useState<MatchFixture[]>([]),
    [selectedId, setSelectedId] = useState<number | null>(null),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [optionsError, setOptionsError] = useState("");
  const [selector, setSelector] = useState<"country" | "league" | null>(null),
    [query, setQuery] = useState("");
  const [teamFocus, setTeamFocus] = useState<"homeTeam" | "awayTeam" | null>(
    null,
  );
  const homeAnchor = useRef<View>(null);
  const awayAnchor = useRef<View>(null);
  const pageScroll = useRef<ScrollView>(null);
  const teamSuggestions =
    teamFocus && fold(filters[teamFocus])
      ? options.teams
          .filter((v) => optionMatchesSearch(v, fold(filters[teamFocus])))
          .slice(0, 6)
      : [];
  const showTeamSuggestions =
    teamFocus &&
    teamSuggestions.length > 0 &&
    !teamSuggestions.some((v) => fold(v) === fold(filters[teamFocus]));
  const [cardOpen, setCardOpen] = useState(false);
  const [plan, setPlan] = useState<Plan>("Free");
  const [planResolved, setPlanResolved] = useState(false);
  const [showPlanNudge, setShowPlanNudge] = useState(false);
  const [favorites, setFavorites] = useState<FavoriteMatch[]>([]);
  const [portfolioLoading, setPortfolioLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const favoritesVersion = useRef(0);
  const cacheUser = useRef<number | null>(null);
  const lastSearch = useRef<CachedFixtureSearch | null>(null);
  const version = useRef(0);
  useEffect(() => {
    return () => {
      version.current++;
    };
  }, []);
  useFocusEffect(
    React.useCallback(() => {
      let active = true;
      const request = ++favoritesVersion.current;
      if (portfolio) {
        setError('');
        setPortfolioLoading(true);
      }
      savedMatches()
        .then((data) => {
          if (!active || request !== favoritesVersion.current) return;
          setFavorites(data);
        })
        .catch((e) => {
          if (active && portfolio)
            setError(e instanceof Error ? e.message : String(e));
        })
        .finally(() => {
          if (active) setPortfolioLoading(false);
        });
      return () => {
        active = false;
      };
    }, [portfolio, retry]),
  );
  useFocusEffect(
    React.useCallback(() => {
      let active = true;
      let restoreVersion = version.current;
      getMe()
        .then(async (me) => {
          if (!active) return;
          if (!portfolio) {
            if (cacheUser.current !== null && cacheUser.current !== me.id) {
              version.current++;restoreVersion=version.current;
              lastSearch.current=null;setRows([]);setSelectedId(null);setSearchedTeamName('');setUsingCachedFixtures(false);setTeamId(undefined);setLeagueId(undefined);
            }
            cacheUser.current=me.id;
          }
          const nextPlan: Plan =
            me.plan === "No Ads Monthly" || me.plan === "Pro Monthly" || me.plan === "Pro Yearly"
              ? me.plan
              : "Free";
          setPlan(nextPlan);
          setPlanResolved(true);
          if (nextPlan !== "Free") setShowPlanNudge(false);
          if (portfolio) return;
          const cached = lastSearch.current ?? await readFixtureSearch(me.id);
          if (!active || version.current !== restoreVersion || cacheUser.current !== me.id || !cached) return;
          if (!lastSearch.current) {
            lastSearch.current=cached;
            setRows(cached.fixtures);setSelectedId(cached.selectedId);setSearchedTeamName(cached.teamName);setUsingCachedFixtures(cached.stale === true);
            setTeamId(cached.teamId);setLeagueId(cached.filterLeagueId);
          }
          if(browseMode!=='team')return;
          try {
            const fresh=await searchTeamFixtures(cached.leagueId,cached.teamId);
            if (!active || version.current !== restoreVersion || cacheUser.current !== me.id) return;
            const selection=lastSearch.current?.selectedId ?? null;
            const matchId=fresh.fixtures.some(f=>f.fixtureId===selection)?selection:fresh.fixtures[0]?.fixtureId??null;
            const updated={...cached,fixtures:fresh.fixtures,selectedId:matchId,stale:fresh.stale};
            lastSearch.current=updated;
            setRows(fresh.fixtures);setSelectedId(matchId);setUsingCachedFixtures(fresh.stale === true);
            void writeFixtureSearch(me.id,updated);
          } catch {
            if (active && version.current === restoreVersion && cached.fixtures.length) setUsingCachedFixtures(true);
          }
        })
        .catch(() => {
          if (!active) return;
          setPlan("Free");
          setPlanResolved(!portfolio);
        });
      return () => {
        active = false;
        if (portfolio) setPlanResolved(false);
        setBannerPrompt(false);
      };
    }, [portfolio,browseMode]),
  );
  useEffect(() => {
    const target = route.params?.fixtureTeam;
    if (portfolio || !target) return;
    setBrowseMode('team');
    let active = true;
    const request = ++version.current;
    setLoading(true);setError('');
    void (async () => {
      try {
        const available = await getTeamFixtureOptions();
        if (!active || version.current !== request) return;
        const team = available.teams.find(t => t.id === Number(target.id));
        if (!team) throw new Error('This team is unavailable for fixture search.');
        setTeamOptions(available);setTeamId(team.id);setLeagueId(undefined);
        await searchTeam(team);
        if(active)nav.setParams({fixtureTeam:undefined,fixtureRequest:undefined});
      } catch (e) {
        if (active && version.current === request) {setError(e instanceof Error?e.message:String(e));setLoading(false);}
      }
    })();
    return () => {active=false;};
  }, [route.params?.fixtureRequest, portfolio]);
  const portfolioFixtures = React.useMemo(
    () =>
      Array.from(
        new Map(
          favorites.map((f) => [f.fixture.fixtureId, f.fixture]),
        ).values(),
      ),
    [favorites],
  );
  const portfolioLeagues = Array.from(new Map(portfolioFixtures.map(f=>[
    JSON.stringify([f.country.name,f.league.name]), {key:JSON.stringify([f.country.name,f.league.name]),name:`${f.country.name || '—'} | ${f.league.name}`},
  ])).values()).sort((a,b)=>a.name.localeCompare(b.name));
  const leagueFixtures = portfolioFixtures.filter(f=>!portfolioLeague || JSON.stringify([f.country.name,f.league.name])===portfolioLeague);
  const portfolioTeams = Array.from(new Map(leagueFixtures.flatMap(f=>[f.homeTeam,f.awayTeam]).map(team=>[team.id,{key:String(team.id),name:team.name}])).values()).sort((a,b)=>a.name.localeCompare(b.name));
  const visibleRows = portfolio
    ? leagueFixtures.filter(f=>!portfolioTeamId || f.homeTeam.id===portfolioTeamId || f.awayTeam.id===portfolioTeamId)
    : rows;
  const remove = (fixture: MatchFixture) =>
    Alert.alert(
      tr ? "Portföyden kaldır" : "Remove from portfolio",
      fixture.name,
      [
        { text: tr ? "İptal" : "Cancel", style: "cancel" },
        {
          text: tr ? "Kaldır" : "Remove",
          style: "destructive",
          onPress: async () => {
            if (deletingId !== null) return;
            setDeletingId(fixture.fixtureId);
            favoritesVersion.current++;
            try {
              await deleteSavedMatch(fixture.fixtureId);
              setFavorites((v) =>
                v.filter((f) => f.fixture.fixtureId !== fixture.fixtureId),
              );
            } catch (e) {
              Alert.alert(
                tr ? "Silinemedi" : "Delete failed",
                e instanceof Error ? e.message : String(e),
              );
            } finally {
              setDeletingId(null);
            }
          },
        },
      ],
    );
  const update = (key: keyof MatchFilters, value: string) =>
    setFilters((f) => ({ ...f, [key]: value }));
  const selected = !portfolio && browseMode==='daily' ? dailySelection :
    visibleRows.find((f) => f.fixtureId === selectedId) || visibleRows[0];
  async function search() {
    setTeamFocus(null);
    const invalid = dateValidation(filters, tr);
    if (invalid) {
      setError(invalid);
      return;
    }
    const current = effectiveMatchFilters(filters);
    setFilters(current);
    const token = ++version.current;
    setLoading(true);
    setError("");
    try {
      const result = await searchMatches(current);
      if (token !== version.current) return;
      setRows(result.fixtures);
      setSelectedId(result.fixtures[0]?.fixtureId ?? null);
    } catch (e) {
      if (token === version.current) {
        setError(e instanceof Error ? e.message : String(e));
        setRows([]);
        setSelectedId(null);
      }
    } finally {
      if (token === version.current) setLoading(false);
    }
  }
  const reset = () => {
    setCardOpen(false);
    setTeamFocus(null);
    version.current++;
    setLoading(false);
    setFilters(EMPTY_MATCH_FILTERS);
    setRows([]);
    setSelectedId(null);
    setShowPlanNudge(false);
    setError("");
    setRetry((n) => n + 1);
  };
  const selectMatch = async (fixture: MatchFixture, mode = browseMode) => {
    if(portfolio||mode==='team')setSelectedId(fixture.fixtureId);
    if (!portfolio && mode==='team' && lastSearch.current && cacheUser.current !== null) {
      lastSearch.current={...lastSearch.current,selectedId:fixture.fixtureId};
      void writeFixtureSearch(cacheUser.current,lastSearch.current);
    }
    setShowPlanNudge(false);
    if (!planResolved || plan !== "Free") return;
    const count = await incrementMatchCardPlanNudgeCount();
    setShowPlanNudge(shouldShowMatchCardPlanNudge(count));
  };
  function openDailyMatch(fixture: MatchFixture) {
    setDailySelection(fixture);
    setCardOpen(true);
    void selectMatch(fixture, 'daily');
  }
  const incomingDailyFixture = route.params?.dailyFixture;
  useEffect(() => {
    if (!focused || portfolio || !incomingDailyFixture) return;
    setBrowseMode('daily');
    openDailyMatch(incomingDailyFixture);
    nav.setParams({ dailyFixture: undefined });
  }, [focused, portfolio, incomingDailyFixture]);
  const labels: Record<keyof MatchFilters, string> = {
    country: tr ? "Ülke" : "Country",
    league: tr ? "Lig" : "League",
    homeTeam: tr ? "Ev Sahibi Takım" : "Home Team",
    awayTeam: tr ? "Deplasman Takımı" : "Away Team",
    startDate: tr ? "Başlangıç Tarihi" : "Start Date",
    endDate: tr ? "Bitiş Tarihi" : "End Date",
  };
  const choices =
    selector === "country"
      ? options.countries
      : selector === "league"
        ? options.leagues
        : [];
  const openPlans = () => {
    // The report can be nested inside the portfolio match-card modal.
    setCardOpen(false);
    requestAnimationFrame(() => nav.navigate("ManagePlan"));
  };

  async function openDailyReport(fixture:MatchFixture) {
    const type=matchSaveType(fixture);
    if(!type || (type==='pre_match'&&fixture.forecastAvailable!==true) || dailyReportOpening.current || dailyReport || ads.busy)return;
    dailyReportOpening.current=true;
    try {
      await ads.run(type==='pre_match'?'preMatchReport':'postMatchReport',()=>setDailyReport({fixture,type}));
    } catch(error) {
      Alert.alert(tr?'Rapor hatası':'Report error',String(error));
    } finally {dailyReportOpening.current=false;}
  }

  const matchCardContent = selected ? (
    <View>
      <View style={s.portfolioMatchHeader}>
        <View style={s.portfolioCompetitionRow}>
          <MatchCrest imageUrl={selected.league.imageUrl} fallback={sportmonksLeagueImage(selected.league.id)}
            league size={24} testID="match-card-league-crest" />
          <Text style={s.portfolioCompetition}>{[selected.country.name, selected.league.name].filter(Boolean).join(' · ')}</Text>
        </View>
        <Text style={s.portfolioMatchDate}>{fixtureDate(selected.startingAt, tr)} · {matchStateLabel(selected, tr)}</Text>
      </View>
      <View style={[s.teams, s.portfolioTeams]}>
        <Side team={selected.homeTeam} />
        <View style={s.portfolioScoreBox}>
          <Text style={[s.score, s.portfolioScore]}>{matchScore(selected)}</Text>
        </View>
        <Side team={selected.awayTeam} />
      </View>
      <MatchReportActions
        key={selected.fixtureId}
        fixture={selected}
        favorites={favorites}
        tr={tr}
        onOpenPlans={openPlans}
        portfolio
      />
      {ads.fallback}
      {!portfolio && showPlanNudge && plan === "Free" ? (
        <PlanDiscoveryNudge
          onClose={() => setShowPlanNudge(false)}
          onOpenPlans={openPlans}
        />
      ) : null}
    </View>
  ) : (
    <Text style={s.empty}>
      {tr
        ? "Detaylarını görmek için bir maç seçin."
        : "Select a match to view its details."}
    </Text>
  );
  const matchCard = (
    <Frame
      title={tr ? "Maç Kartı" : "Match Card"}
      action={
        browseMode === 'daily' ? (
          <Pressable
            accessibilityLabel={tr ? "Maç kartını kapat" : "Close match card"}
            hitSlop={12}
            onPress={() => setCardOpen(false)}
          >
            <X size={22} color={DANGER} />
          </Pressable>
        ) : undefined
      }
    >
      {matchCardContent}
    </Frame>
  );
  const widths = [2.15, 0.85, 1.05, 0.72];
  return (
    <View style={{ flex: 1, backgroundColor:BG }}>
      {!portfolio && <View style={s.matchModes}>
        {(['daily', 'team'] as const).map(mode => (
          <Pressable key={mode} testID={`explore-match-mode-${mode}`} accessibilityRole="tab"
            accessibilityState={{ selected: browseMode === mode }}
            onPress={() => { setCardOpen(false); setBrowseMode(mode); }}
            style={[s.matchMode, browseMode === mode && s.matchModeActive]}>
            <Text style={[s.matchModeText, browseMode === mode && s.matchModeTextActive]}>
              {mode === 'daily' ? (tr ? 'Günün Maçları' : 'Daily Matches') : (tr ? 'Takım Fikstürü' : 'Team Fixtures')}
            </Text>
          </Pressable>
        ))}
      </View>}
      {!portfolio&&browseMode==='daily'?<DailyFixtureBrowser todayRequest={route.params?.view === 'daily' ? route.params.viewRequest : undefined} showBanners={planResolved && plan === "Free"} tr={tr} onOpenReport={fixture=>void openDailyReport(fixture)} reportBusy={ads.busy} onFixtures={updateDailyFixtures} onSelect={openDailyMatch}/>:<ScrollView
        ref={pageScroll}
        onScrollBeginDrag={() => setTeamFocus(null)}
        style={{ flex: 1, backgroundColor: BG }}
        contentContainerStyle={s.page}
        keyboardShouldPersistTaps="handled"
      >
        {!portfolio ? (
          <PortfolioFilters active={Boolean(teamId || leagueId)}
            onClear={() => { setLeagueId(undefined); setTeamId(undefined); setRetry(v => v + 1); clearTeamResults(); }}
            footer={
              <>
                <Pressable testID="explore-fixture-search" accessibilityRole="button"
                  disabled={!teamId || loading || teamOptionsLoading} onPress={() => void searchTeam()}
                  style={[s.button, (!teamId || loading || teamOptionsLoading) && s.disabled]}>
                  <Text style={s.green}>{loading ? (tr ? 'Aranıyor' : 'Searching') : (tr ? 'Fikstürü göster' : 'Show fixtures')}</Text>
                </Pressable>
                {teamOptionsLoading && <ActivityIndicator color={ACCENT} />}
                {!!optionsError && <Pressable onPress={() => setRetry(v => v + 1)}><Text style={s.error}>{optionsError}</Text></Pressable>}
                {!!error && (
                  <View>
                    <Text accessibilityLiveRegion="polite" style={s.error}>{error}</Text>
                    <Pressable accessibilityRole="button" testID="team-fixture-retry" disabled={!teamId || loading}
                      style={s.portfolioRetry} onPress={() => void searchTeam()}>
                      <Text style={s.green}>{tr ? 'Tekrar dene' : 'Retry'}</Text>
                    </Pressable>
                  </View>
                )}
              </>
            }
          >
            <View style={s.portfolioFilters}>
              <PortfolioSelectionField testID="explore-fixture-team" label={tr ? 'Takım' : 'Team'}
                placeholder={tr ? 'Takım seç' : 'Select team'} disabled={teamOptionsLoading} single
                options={teamOptions.teams.map(team => ({ key: String(team.id), name: team.name }))}
                value={teamId === undefined ? [] : [String(teamId)]}
                onChange={([key]) => { clearTeamResults(); setTeamId(key === undefined ? undefined : Number(key)); }} />
              <PortfolioSelectionField testID="explore-fixture-league" label={tr ? 'Lig' : 'League'}
                placeholder={tr ? 'Lig seç' : 'Select league'} disabled={teamOptionsLoading} single
                options={teamOptions.leagues.map(league => ({ key: String(league.id), name: `${league.country || '—'} | ${league.name}` }))}
                value={leagueId === undefined ? [] : [String(leagueId)]}
                onChange={([key]) => { clearTeamResults(); setLeagueId(key === undefined ? undefined : Number(key)); if (key) setTeamId(undefined); }} />
            </View>
          </PortfolioFilters>
        ) : (
        <PortfolioFilters
          active={Boolean(portfolioLeague || portfolioTeamId)}
          onClear={() => {setPortfolioLeague('');setPortfolioTeamId(undefined);}}
        >
          <View style={s.portfolioFilters}>
            <PortfolioSelectionField
              testID="match-portfolio-filter-team" label={tr ? 'Takım' : 'Team'}
              placeholder={tr ? 'Takım seç' : 'Select team'} options={portfolioTeams}
              disabled={portfolioLoading} single value={portfolioTeamId === undefined ? [] : [String(portfolioTeamId)]}
              onChange={([key]) => setPortfolioTeamId(key === undefined ? undefined : Number(key))}
            />
            <PortfolioSelectionField
              testID="match-portfolio-filter-league" label={tr ? 'Lig' : 'League'}
              placeholder={tr ? 'Lig seç' : 'Select league'} options={portfolioLeagues}
              disabled={portfolioLoading} single value={portfolioLeague ? [portfolioLeague] : []}
              onChange={([key]) => { setPortfolioLeague(key ?? ''); setPortfolioTeamId(undefined); }}
            />
          </View>
        </PortfolioFilters>
        )}
        {focused && planResolved && plan === 'Free' && !tutorial.active
          && (portfolio || browseMode === 'team') && <>
          <InlineBannerSlot canLoad tr={tr} onClose={()=>setBannerPrompt(true)}/>
          <BannerAdFreePrompt visible={bannerPrompt} tr={tr} onClose={()=>setBannerPrompt(false)}/>
        </>}
        {portfolio
          ? [0, 1].map(frame => <TutorialPageGuide key={frame} page="matchPortfolio" frame={frame} onShow={y => pageScroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true })} />)
          : <TutorialPageGuide page="matchTeam" frame={0} onShow={y => pageScroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true })} />}
        <Frame
          title={
            portfolio
              ? tr
                ? "Kayıtlı maçlar"
                : "Saved matches"
              : tr
                ? (searchedTeamName ? `${searchedTeamName} Fikstürü` : "Takım Fikstürü")
                : (searchedTeamName ? `${searchedTeamName} Fixtures` : "Team Fixtures")
          }
          headingGap={portfolio ? 10 : 16}
        >
          {!portfolio && usingCachedFixtures && (
            <Text testID="team-fixtures-cached-notice" accessibilityLiveRegion="polite" style={s.fixtureCacheNotice}>
              {tr ? 'Fikstür güncellenemedi. Son kaydedilen maçlar gösteriliyor.' : 'Fixtures couldn’t be refreshed. Showing the last saved results.'}
            </Text>
          )}
          {portfolio && !!error && (
            <Pressable accessibilityRole="button" style={s.portfolioRetry} onPress={() => setRetry(n => n + 1)}>
              <Text style={s.error}>{error}</Text>
              <Text style={s.green}>{tr ? 'Tekrar Dene' : 'Retry'}</Text>
            </Pressable>
          )}
          {portfolio ? (!portfolioLoading && !portfolioFixtures.length && !error ? <View style={{gap:16}}>
            <Text style={{color:MUTED,fontSize:14,lineHeight:21}}>{tr?'Maçları keşfet, takip etmek istediklerini portföyüne ekle.':'Discover matches and add the ones you want to follow to your portfolio.'}</Text>
            <WorkspaceSourceActions plain sources={[
              {label:tr?'Maç Merkezi':'Match Center',Icon:CalendarSearch,onPress:()=>nav.navigate('MatchPool')},
              {label:tr?'Skor Tahmin Ligi':'Score Prediction League',Icon:Goal,onPress:()=>nav.navigate('ScorePrediction')},
            ]}/>
          </View> : <MatchPortfolioTable
              rows={visibleRows}
              selectedId={selected?.fixtureId}
              tr={tr}
              loading={portfolioLoading}
              deletingId={deletingId}
              onSelect={(id) => {
                setSelectedId(id);
                setCardOpen(true);
              }}
              onDelete={remove}
            />
          ) : (
            <>
              <View style={table.table} testID="explore-team-fixture-results">
                <View style={[table.row, table.header]}>
                  {(tr
                    ? ["Maç Adı", "Lig", "Zaman", "Skor"]
                    : ["Match Name", "League", "Time", "Score"]
                  ).map((label, i) => (
                    <View
                      key={label}
                      style={[
                        s.matchHeaderCell,
                        { flex: widths[i] },
                        i === 0 && s.fixtureNameHeader,
                      ]}
                    >
                      <Text numberOfLines={1} style={s.matchHeaderText}>{label}</Text>
                    </View>
                  ))}
                </View>
                <ScrollView
                  nestedScrollEnabled
                  style={{ maxHeight: Math.min(360, height * 0.38) }}
                  contentContainerStyle={{ minHeight: 144 }}
                >
                  {loading && !rows.length ? (
                    <ActivityIndicator color={ACCENT} style={s.empty} />
                  ) : rows.length ? (
                    rows.map((f) => (
                      <Pressable
                        key={f.fixtureId}
                        testID={`match-result-${f.fixtureId}`}
                        accessibilityRole="button"
                        accessibilityLabel={f.name}
                        accessibilityState={{
                          selected: selected?.fixtureId === f.fixtureId,
                        }}
                        onPress={() => void selectMatch(f)}
                        style={[
                          table.row,
                          s.fixtureRow,
                          selected?.fixtureId === f.fixtureId && table.selected,
                        ]}
                      >
                        <View style={[s.fixtureNames, { flex: widths[0] }]}>
                          {[f.homeTeam, f.awayTeam].map((team, index) => (
                            <View key={index} style={s.fixtureTeam}>
                              <MatchCrest imageUrl={team.imageUrl} fallback={sportmonksTeamImage(team.id)} testID="fixture-team-crest" />
                              <Text numberOfLines={2} style={s.fixtureNameCell}>{tableCellValue(team.name)}</Text>
                            </View>
                          ))}
                        </View>
                        <View style={[s.fixtureLeague, { flex: widths[1] }]}>
                          <MatchCrest imageUrl={f.league.imageUrl} fallback={sportmonksLeagueImage(f.league.id)} league size={18} testID="fixture-league-crest" />
                          <Text numberOfLines={2} style={s.fixtureLeagueText}>
                            {[shortCountry(f.country.name), comparisonSourceShortLabel({
                              competition: f.league.name,
                              team: '',
                            })].filter(Boolean).join(' · ')}
                          </Text>
                        </View>
                        <Text numberOfLines={2} style={[table.cell, { flex: widths[2] }]}>{fixtureDate(f.startingAt, tr)}</Text>
                        <Text numberOfLines={1} testID={`fixture-score-${f.fixtureId}`}
                          style={[table.cell, s.fixtureScore, { flex: widths[3] }]}>
                          {matchScore(f)}
                        </Text>
                      </Pressable>
                    ))
                  ) : (
                    <Text style={s.empty}>
                      {tr
                        ? "Filtrelerle arama yaparak maçları listeleyin."
                        : "Select a team and press Search to view its fixtures."}
                    </Text>
                  )}
                </ScrollView>
              </View>
            </>
          )}
        </Frame>
        {!portfolio && <TutorialPageGuide page="matchTeam" frame={1} onShow={y => pageScroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true })} />}
        {!portfolio && matchCard}
        {selector !== null && (
          <Modal
            visible
            transparent
            animationType="fade"
            onRequestClose={() => setSelector(null)}
          >
            <View style={s.backdrop}>
              <View style={[s.modal, { maxHeight: height * 0.8 }]}>
                <View style={s.cardHeading}>
                  <Text style={[FRAME_TITLE, { flex: 1 }]}>
                    {selector ? labels[selector] : ""}
                  </Text>
                  <Pressable hitSlop={12} onPress={() => setSelector(null)}>
                    <X size={22} color={DANGER} />
                  </Pressable>
                </View>
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  style={[
                    s.inputRow,
                    { padding: 12, color: TEXT, marginVertical: 12 },
                  ]}
                  placeholder={tr ? "Ara" : "Search"}
                  placeholderTextColor={MUTED}
                />
                <FlatList
                  data={choices.filter((v) => fold(v).includes(fold(query)))}
                  keyExtractor={(v) => v}
                  keyboardShouldPersistTaps="handled"
                  initialNumToRender={12}
                  maxToRenderPerBatch={12}
                  windowSize={5}
                  contentContainerStyle={{gap:8}}
                  ListHeaderComponent={
                    <Pressable
                      style={s.option}
                      onPress={() => {
                        update(selector, "");
                        setSelector(null);
                      }}
                    >
                      <Text style={s.green}>{tr ? "Tümü" : "All"}</Text>
                    </Pressable>
                  }
                  ListEmptyComponent={
                    <Text style={s.empty}>
                      {tr ? "Sonuç bulunamadı." : "No results found."}
                    </Text>
                  }
                  renderItem={({ item }) => (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{selected:filters[selector] === item}}
                      style={[
                        s.option,
                        filters[selector] === item && s.filterSelected,
                      ]}
                      onPress={() => {
                        update(selector, item);
                        setSelector(null);
                      }}
                    >
                      <Text style={[s.text,{fontWeight:"700"}]}>{item}</Text>
                    </Pressable>
                  )}
                />
              </View>
            </View>
          </Modal>
        )}
      </ScrollView>}
      {(portfolio || browseMode === 'daily') && cardOpen && selected && (
        <PortfolioCardModal title={tr ? 'Maç Kartı' : 'Match Card'} onClose={() => setCardOpen(false)}>
          {matchCardContent}
        </PortfolioCardModal>
      )}
      {dailyReport?.type==='pre_match'&&<PreMatchReportModal initialSection="forecast" fixture={dailyReport.fixture} tr={tr} onClose={()=>setDailyReport(null)} onOpenPlans={()=>{setDailyReport(null);openPlans();}}/>}
      {dailyReport?.type==='post_match'&&<PostMatchReportModal visible fixture={dailyReport.fixture} tr={tr} onClose={()=>setDailyReport(null)} onOpenPlans={()=>{setDailyReport(null);openPlans();}}/>}
      {!portfolio&&browseMode==='daily'&&!cardOpen&&ads.fallback}
      <TeamSuggestionsOverlay
        anchor={teamFocus === "awayTeam" ? awayAnchor : homeAnchor}
        visible={!!showTeamSuggestions}
        options={teamSuggestions}
        onSelect={(name) => {
          if (teamFocus) update(teamFocus, name);
          setTeamFocus(null);
        }}
      />
    </View>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {ACCENT, BG, CARD, DANGER, JADE, LINE, MUTED, PANEL, SELECTED, TEXT, FRAME_STRIPE, FRAME_HEADING, FRAME_TITLE, themeColor} = colors;
  const table = __getThemed_table(colors);
  const s = StyleSheet.create({
  page: { padding: 16, gap: 16, paddingBottom: 40 },
  frame: {
    padding: 16,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 0,
    backgroundColor: PANEL,
  },
  matchModes: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 12 },
  matchMode: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', padding: 8, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
  matchModeActive: { backgroundColor: SELECTED, borderColor: JADE },
  matchModeText: { color: MUTED, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  matchModeTextActive: { color: JADE },
  portfolioFilters: { flexDirection: 'row', gap: 10 },
  portfolioRetry: { minHeight: 44, justifyContent: 'center' },
  portfolioTitle: { color: TEXT, fontSize: 18, fontWeight: '700', letterSpacing: -0.25 },
  fields: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  field: { width: "48%", marginBottom: 12 },
  label: { fontSize: 12, fontWeight: "700", color: MUTED, marginBottom: 6 },
  text: { fontSize: 13, color: TEXT },
  green: { fontSize: 13, fontWeight: "600", color: JADE },
  matchHeaderCell: {
    minWidth: 0,
    paddingHorizontal: 3,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  fixtureNameHeader: { alignItems: 'flex-start', paddingLeft: 10 },
  fixtureCacheNotice: { color: MUTED, fontSize: 12, marginBottom: 10 },
  fixtureRow: { alignItems: 'center' },
  fixtureNames: { minWidth: 0, paddingLeft: 8, paddingVertical: 8, gap: 4 },
  fixtureTeam: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  fixtureNameCell: { flex: 1, color: TEXT, fontSize: 12, fontWeight: '600' },
  fixtureLeague: { minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 3 },
  fixtureLeagueText: { color: MUTED, fontSize: 10, textAlign: 'center' },
  fixtureScore: { fontVariant: ['tabular-nums'] },
  matchHeaderText: { ...table.headerText, fontSize: 10.5, textAlign: "center" },
  inputRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 12,
  },
  inputText: { flex: 1, minWidth: 0, color: TEXT, padding: 12, fontSize: 13 },
  chip: {
    flexDirection: "row",
    gap: 4,
    alignItems: "center",
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 10,
    padding: 7,
    maxWidth: 200,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: LINE,
    minHeight: 44,
    padding: 12,
    backgroundColor: SELECTED,
  },
  disabled: { opacity: 0.4 },
  error: { color: DANGER, fontSize: 13, marginTop: 12 },
  empty: { padding: 24, textAlign: "center", color: MUTED, fontSize: 13 },
  cardHeading: { flexDirection: "row", alignItems: "center", gap: 10 },
  portfolioMatchHeader: { gap: 4, paddingBottom: 12 },
  portfolioCompetitionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  portfolioCompetition: { color: JADE, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  portfolioMatchDate: { color: MUTED, fontSize: 12 },
  portfolioTeams: { marginVertical: 0, paddingVertical: 18, paddingHorizontal: 8, backgroundColor: CARD, borderWidth: 1, borderColor: LINE },
  portfolioScoreBox: { alignItems: 'center', minWidth: 52 },
  portfolioScore: { fontSize: 24, fontVariant: ['tabular-nums'], fontWeight: '700' },
  portfolioCrest: { width: 48, height: 48 },
  teams: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: 28,
  },
  side: { flex: 1, alignItems: "center", gap: 10 },
  score: { fontSize: 23, color: TEXT, fontWeight: "900" },
  state: {
    maxWidth: "42%",
    color: ACCENT,
    fontWeight: "800",
    fontSize: 11,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 14,
    padding: 8,
  },
  backdrop: {
    flex: 1,
    backgroundColor: themeColor("rgba(0,0,0,.8)", 'surface'),
    justifyContent: "center",
    padding: 20,
  },
  modal: {
    backgroundColor: PANEL,
    borderWidth: 1,
    borderColor: ACCENT,
    borderRadius: 20,
    padding: 16,
  },
  filterSelected: {borderColor:ACCENT,backgroundColor:themeColor("rgba(22,163,74,0.12)", 'surface')},
  chipText: {color:ACCENT,fontSize:11,fontWeight:"800",flexShrink:1},
  option: {padding:14,minHeight:44,borderRadius:12,borderWidth:1,borderColor:LINE,backgroundColor:CARD},
});
  return {ACCENT, BG, CARD, DANGER, LINE, MUTED, PANEL, TEXT, FRAME_STRIPE, FRAME_HEADING, FRAME_TITLE, table, s, themeColor};
});
