import { tableCellValue } from '@/utils/tableCellValue';
import PortfolioFilters from '@/components/PortfolioFilters';
import PortfolioSelectionField from '@/components/PortfolioSelectionField';
import type { MainTabsParamList } from '@/types';
import InlineBannerSlot from '@/ads/InlineBannerSlot';
import BannerAdFreePrompt from '@/components/BannerAdFreePrompt';
import { readSeasonSearch, writeSeasonSearch } from '@/services/seasonDataCache';
import { recordRecentSearch } from '@/services/recentSearches';
import { cleanImageUrl, sportmonksLeagueImage, sportmonksTeamImage } from '@/utils/sportmonksImages';
import SeasonMetricCategory from '@/components/SeasonMetricCategory';
import { normalizeSearchText } from '@/utils/searchSuggestions';
import { useWorkspaceActionAd } from '@/ads/useWorkspaceActionAd';
import ComparisonUnitSwitch from "@/components/ComparisonUnitSwitch";
import PlanDiscoveryNudge from "@/components/PlanDiscoveryNudge";
import { getWorkspaceTableStyles as __getThemed_poolTableStyles } from "@/components/poolTableStyles";
import { TutorialPageGuide, useTutorial } from "@/components/Tutorial";
import { useMatchup } from "@/context/MatchupContext";
import {
aggregateSeasonPlayerRow,
getSeasonPlayerOptions,
getSeasonPlayerRows,
searchSeasonPlayers,
type SeasonAggregate,
type SeasonDataRow,
type SeasonPlayerCandidate,
type SeasonPlayerRows,
} from "@/services/seasonData";
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import type { MetricUnit } from "@/utils/comparisonGroups";
import {
careerMetricTitle,
filterSeasonRows,
seasonMatchupRow,
seasonMetricGroups,
} from "@/utils/seasonData";
import {
primarySeasonRole,
shortPlayer,
shortSeason,
shortTeam,
} from "@/utils/seasonTableLabels";
import { useFocusEffect,useIsFocused,useNavigation,useRoute,type RouteProp } from "@react-navigation/native";
import React from "react";
import { useTranslation } from "react-i18next";
import {
ActivityIndicator,
Image,
Alert,
Pressable,
ScrollView,
StyleSheet,
Text,
TextInput,
useWindowDimensions,
View,
} from "react-native";

import {
incrementSeasonHistoryPlanNudgeCount,
shouldShowSeasonHistoryPlanNudge,
} from "@/ads/adGating";
import { getMe,type Plan } from "@/services/api";

function Frame({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const themed = useThemedStyles(getModuleTheme);
  const { styles, FRAME_HEADING } = themed;

  return (
    <View style={styles.panel}>
      <View style={[FRAME_HEADING, { marginBottom: 14 }]}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}
function PlayerHeading({ name, imageUrl, detail }: { name: string; imageUrl?: string | null; detail: string }) {
  const {styles} = useThemedStyles(getModuleTheme);
  const uri=cleanImageUrl(imageUrl);
  const [failed,setFailed]=React.useState(false);
  React.useEffect(()=>setFailed(false),[uri]);
  return (
    <View style={styles.playerHeading} testID="career-player-heading">
      {uri && !failed
        ? <Image source={{ uri }} resizeMode="cover" onError={() => setFailed(true)} style={styles.playerPhoto} />
        : <View style={[styles.playerPhoto, styles.playerInitials]}>
            <Text style={styles.muted}>{name.split(/\s+/).slice(0, 2).map(part => part[0]).join('')}</Text>
          </View>}
      <View style={styles.recordIdentity}>
        <Text style={styles.playerName}>{name}</Text>
        {!!detail && <Text style={styles.muted}>{detail}</Text>}
      </View>
    </View>
  );
}
function CareerCrest({ uri, fallbackUri, size, kind = 'team', testID }: {
  uri?: string;
  fallbackUri?: string;
  size: number;
  kind?: 'team' | 'league';
  testID?: string;
}) {
  const { styles } = useThemedStyles(getModuleTheme);
  const [failedUri, setFailedUri] = React.useState<string>();
  const [failedFallback, setFailedFallback] = React.useState<string>();
  const source = uri && uri !== failedUri ? uri
    : fallbackUri !== failedFallback ? fallbackUri : undefined;
  if (!source) return null;

  return (
    <Image
      testID={testID}
      source={{ uri: source }}
      resizeMode="contain"
      accessible={false}
      style={[{ width: size, height: size }, kind === 'league' && styles.leagueCrest]}
      onError={() => {
        if (source === uri) setFailedUri(source);
        if (source === fallbackUri) setFailedFallback(source);
      }}
    />
  );
}
function Status({
  message,
  busy,
  error,
  retry,
}: {
  message: string;
  busy?: boolean;
  error?: boolean;
  retry?: () => void;
}) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, ACCENT, DANGER} = themed;

  const { i18n } = useTranslation();
  return (
    <View style={styles.status}>
      {busy && <ActivityIndicator color={ACCENT} />}
      <Text style={[styles.muted, error && { color: DANGER }]}>{message}</Text>
      {retry && (
        <Pressable onPress={retry} style={styles.button}>
          <Text style={styles.green}>
            {i18n.language.startsWith("tr") ? "Tekrar dene" : "Retry"}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
function Choice({ label, value, options, onChange }: {
  label: string; value: string; options: string[]; onChange: (value: string) => void;
}) {
  return <PortfolioSelectionField testID={`season-filter-${label}`} label={label} placeholder={label}
    single options={options} value={value ? [value] : []} onChange={([next]) => onChange(next ?? '')} />;
}

function Table({
  headers,
  widths,
  children,
  height,
}: {
  headers: string[];
  widths: number[];
  children: React.ReactNode;
  height: number;
}) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles} = themed;

  return (
    <View style={styles.table}>
      <View>
        <View style={[styles.tableRow, styles.tableHeader]}>
          {headers.map((v, i) => (
            <View
              key={i}
              style={[
                styles.tableHeaderCell,
                { width: widths[i] },
                i > 0 && styles.tableHeaderSeparator,
              ]}
            >
              <Text numberOfLines={1} style={styles.tableHeaderText}>{v}</Text>
            </View>
          ))}
        </View>
        <ScrollView style={{ maxHeight: height }} nestedScrollEnabled>
          {children}
        </ScrollView>
      </View>
    </View>
  );
}
const errorText = (error: unknown) =>
  error instanceof Error ? error.message : String(error);
const unique = (
  rows: SeasonDataRow[],
  key: "seasonName" | "teamName" | "leagueName",
) =>
  [...new Set(rows.map((row) => row[key]).filter(Boolean))].sort((a, b) =>
    key === "seasonName" ? b.localeCompare(a) : a.localeCompare(b),
  );

function defaultSeasonRecord({ player, rows }: SeasonPlayerRows) {
  const newest = rows[0];
  if (!newest) return null;
  const domestic = rows.filter(row => row.leagueType === 'league' && row.leagueSubType === 'domestic');
  const newestDomestic = domestic.filter(row => row.seasonName === newest.seasonName);
  return newestDomestic.find(row => row.teamName === player.latestTeam) ?? newestDomestic[0] ?? domestic[0] ?? newest;
}

export default function SeasonDataScreen() {
  const themed = useThemedStyles(getModuleTheme);
  const { styles, MUTED, ACCENT } = themed;

  const ads = useWorkspaceActionAd();
  const { i18n } = useTranslation(),
    tr = i18n.language.startsWith("tr");
  const nav = useNavigation<any>();
  const historyRequest = useRoute<RouteProp<MainTabsParamList, 'SeasonData'>>().params;
  const linkedPlayer = historyRequest?.player;
  const handledHistory = React.useRef<MainTabsParamList['SeasonData']>(undefined);
  const isFocused = useIsFocused();
  const tutorial = useTutorial();
  const { height, width } = useWindowDimensions();
  const matchup = useMatchup();
  const pageScroll = React.useRef<ScrollView>(null);
  const [query, setQuery] = React.useState(""),
    [country, setCountry] = React.useState(""),
    [countries, setCountries] = React.useState<string[]>([]);
  const [candidates, setCandidates] = React.useState<SeasonPlayerCandidate[]>(
      [],
    ),
    [searched, setSearched] = React.useState(false),
    [searching, setSearching] = React.useState(false),
    [searchError, setSearchError] = React.useState("");
  const [candidate, setCandidate] =
      React.useState<SeasonPlayerCandidate | null>(null),
    [data, setData] = React.useState<SeasonPlayerRows | null>(null),
    [rowsLoading, setRowsLoading] = React.useState(false),
    [rowsError, setRowsError] = React.useState("");
  const [selected, setSelected] = React.useState<SeasonDataRow | null>(null),
    [aggregate, setAggregate] = React.useState<SeasonAggregate | null>(null),
    [aggregateLoading, setAggregateLoading] = React.useState(false),
    [aggregateError, setAggregateError] = React.useState(""),
    [retry, setRetry] = React.useState(0);
  const [plan, setPlan] = React.useState<Plan>("Free");
  const [planResolved, setPlanResolved] = React.useState(false);
  const [bannerPrompt, setBannerPrompt] = React.useState(false);
  const [showPlanNudge, setShowPlanNudge] = React.useState(false);
  const [season, setSeason] = React.useState(""),
    [team, setTeam] = React.useState(""),
    [competition, setCompetition] = React.useState(""),
    [unit, setUnit] = React.useState<MetricUnit>("perMatch");
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const [categoryKey, setCategoryKey] = React.useState('');
  const [historyRetry, setHistoryRetry] = React.useState(0);
  const cacheOwner = React.useRef<number | null>(null);
  const searchVersion = React.useRef(0),
    rowVersion = React.useRef(0);
  const [optionsError, setOptionsError] = React.useState("");
  useFocusEffect(
    React.useCallback(() => {
      let active = true;
      getMe()
        .then(async (me) => {
          if (!active) return;
          const nextPlan: Plan =
            me.plan === "No Ads Monthly" || me.plan === "Pro Monthly" || me.plan === "Pro Yearly"
              ? me.plan
              : "Free";
          const incoming = historyRequest?.player;
          if (incoming && handledHistory.current !== historyRequest) {
            const version = ++searchVersion.current;
            rowVersion.current++;
            cacheOwner.current = me.id;
            setPlan(nextPlan);
            setPlanResolved(true);
            setQuery(incoming.name);
            setCountry('');
            setCandidates([]);
            setCandidate(null);
            setData(null);
            setSelected(null);
            setAggregate(null);
            setSeason(''); setTeam(''); setCompetition(''); setFiltersOpen(false); setDetailsOpen(false); setCategoryKey('');
            setSearching(false);
            setSearched(true);
            setRowsError(''); setSearchError('');
            setRowsLoading(true);
            try {
              let detail = incoming.id && Number.isSafeInteger(incoming.id)
                ? await getSeasonPlayerRows(incoming.id).catch(() => null)
                : null;
              const matches = detail ? [] : await searchSeasonPlayers(incoming.name);
              if (!active || version !== searchVersion.current) return;
              const exact = matches.filter(row => normalizeSearchText(row.displayName) === normalizeSearchText(incoming.name));
              const found = exact.length === 1 ? exact[0] : matches.length === 1 ? matches[0] : null;
              if (!detail && found) detail = await getSeasonPlayerRows(found.playerId);
              if (!active || version !== searchVersion.current) return;
              const cached = detail && historyRequest?.resume ? await readSeasonSearch(me.id) : null;
              if (!active || version !== searchVersion.current) return;
              handledHistory.current = historyRequest;
              if (detail) {
                const { player, rows } = detail;
                const cachedRow = cached?.data?.player.playerId === player.playerId
                  ? rows.find(row => row.key === cached.selected?.key)
                  : undefined;
                const selectedRow = cachedRow ?? defaultSeasonRecord(detail);
                const latestRow = rows.find(row => row.teamName === player.latestTeam && row.seasonName === player.latestSeason) ?? rows[0];
                const entry: SeasonPlayerCandidate = found ?? {
                  ...player, matchedAlias: '', latestPosition: latestRow?.positionName ?? '',
                  firstSeason: rows.at(-1)?.seasonName ?? '', rowCount: rows.length,
                };
                const choices = matches.length ? matches : [entry];
                setCandidates(choices); setCandidate(entry); setData(detail); setSelected(selectedRow);
                void writeSeasonSearch(me.id, { query: incoming.name, country: '', candidates: choices, candidate: entry, data: detail, selected: selectedRow })
                  .then(() => recordRecentSearch(me.id, 'season'));
              } else {
                setCandidates(matches);
              }
            } catch (error) {
              if (active && version === searchVersion.current) {
                handledHistory.current = historyRequest;
                setRowsError(errorText(error));
              }
            } finally {
              if (active && version === searchVersion.current) setRowsLoading(false);
            }
            return;
          }
          if (cacheOwner.current !== me.id) {
            cacheOwner.current = null;
            const version = ++searchVersion.current;
            rowVersion.current++;
            setQuery('');setCountry('');setCandidates([]);setCandidate(null);setData(null);setSelected(null);setAggregate(null);setSearched(false);
            const cached = await readSeasonSearch(me.id);
            if (!active || searchVersion.current !== version) return;
            if (cached) {
              cacheOwner.current = me.id;
              setQuery(cached.query);setCountry(cached.country);setCandidates(cached.candidates);setCandidate(cached.candidate);setData(cached.data);setSelected(cached.selected);setSearched(true);
            }else{
              setRowsLoading(true);
              try{
                const candidates=await searchSeasonPlayers('Lionel Messi');
                if(!active || searchVersion.current!==version)return;
                const messi=candidates.find(player=>normalizeSearchText(player.displayName)==='lionel messi');
                if(!messi)throw new Error('Default player unavailable');
                const data=await getSeasonPlayerRows(messi.playerId);
                if(!active || searchVersion.current!==version)return;
                const selected=defaultSeasonRecord(data);
                cacheOwner.current=me.id;
                setQuery('Lionel Messi');setCandidates(candidates);setCandidate(messi);setData(data);setSelected(selected);setSearched(true);
                void writeSeasonSearch(me.id,{isDefault:true,query:'Lionel Messi',country:'',candidates,candidate:messi,data,selected});
              }catch(error){if(active && searchVersion.current===version)setRowsError(errorText(error));}
              finally{if(active && searchVersion.current===version)setRowsLoading(false);}
            }
          }
          setPlan(nextPlan);
          setPlanResolved(true);
          if (nextPlan !== "Free") setShowPlanNudge(false);
        })
        .catch(error => {
          if (!active) return;
          if (historyRequest?.player) {
            setRowsLoading(false);
            setRowsError(errorText(error));
          }
          setPlan("Free");
          setPlanResolved(false);
        });
      return () => {
        active = false;
        setPlanResolved(false);
        setBannerPrompt(false);
      };
    }, [historyRequest, historyRetry]),
  );
  React.useEffect(() => {
    if (linkedPlayer) return;
    let active = true;
    getSeasonPlayerOptions()
      .then((v) => {
        if (active) {
          setCountries(v.nationalities);
          setOptionsError("");
        }
      })
      .catch((e) => active && setOptionsError(errorText(e)));
    return () => {
      active = false;
    };
  }, [retry, linkedPlayer]);
  React.useEffect(
    () => () => {
      searchVersion.current++;
      rowVersion.current++;
    },
    [],
  );
  async function search() {
    if (searching || ads.busy) return;
    const version = ++searchVersion.current;
    setSearched(true);
    setSearchError("");
    setCandidates([]);
    if (query.trim().length < 2) {
      setSearching(false);
      return;
    }
    setSearching(true);
    try {
      await ads.run('seasonSearch', async () => {
      const owner = (await getMe()).id;
      const result = await searchSeasonPlayers(query, country);
      if (version === searchVersion.current) {
        cacheOwner.current = owner;
        setCandidates(result);
        setCandidate(null);setData(null);setSelected(null);setAggregate(null);
        rowVersion.current++;
        void writeSeasonSearch(owner, {query, country, candidates:result, candidate:null, data:null, selected:null})
          .then(() => recordRecentSearch(owner, 'season'));
      }
      });
    } catch (e) {
      if (version === searchVersion.current) setSearchError(errorText(e));
    } finally {
      if (version === searchVersion.current) setSearching(false);
    }
  }
  async function choose(candidate: SeasonPlayerCandidate) {
    const version = ++rowVersion.current;
    setCandidate(candidate);
    setData(null);
    setSelected(null);
    setShowPlanNudge(false);
    setAggregate(null);
    setRowsError("");
    setRowsLoading(true);
    setSeason("");
    setTeam("");
    setCompetition("");
    try {
      const owner = (await getMe()).id;
      const result = await getSeasonPlayerRows(candidate.playerId);
      if (version === rowVersion.current) {
        cacheOwner.current = owner;
        const selectedRow = defaultSeasonRecord(result);
        setData(result);
        setSelected(selectedRow);
        void writeSeasonSearch(owner, {query, country, candidates, candidate, data:result, selected:selectedRow})
          .then(() => recordRecentSearch(owner, 'season'));
      }
    } catch (e) {
      if (version === rowVersion.current) setRowsError(errorText(e));
    } finally {
      if (version === rowVersion.current) setRowsLoading(false);
    }
  }
  const selectCareerRow = async (row: SeasonDataRow | null) => {
    if (selected?.key === row?.key) return;
    setSelected(row);
    if (cacheOwner.current !== null) void writeSeasonSearch(cacheOwner.current, {query, country, candidates, candidate, data, selected:row});
    setShowPlanNudge(false);
    if (!row || !planResolved || plan !== "Free") return;
    const count = await incrementSeasonHistoryPlanNudgeCount();
    setShowPlanNudge(shouldShowSeasonHistoryPlanNudge(count));
  };
  React.useEffect(() => {
    setAggregate(null);
    setAggregateError("");
    setAggregateLoading(false);
    if (!selected || !candidate) return;
    let active = true;
    setAggregateLoading(true);
    aggregateSeasonPlayerRow(candidate.playerId, selected)
      .then((value) => {
        if (active) setAggregate(value);
      })
      .catch((e) => active && setAggregateError(errorText(e)))
      .finally(() => active && setAggregateLoading(false));
    return () => {
      active = false;
    };
  }, [selected, candidate, retry]);
  const visible = filterSeasonRows(data?.rows || [], season, team, competition);
  const recordsBySeason = new Map<string, SeasonDataRow[]>();
  for (const row of visible) {
    const records = recordsBySeason.get(row.seasonName) ?? [];
    records.push(row);
    recordsBySeason.set(row.seasonName, records);
  }
  const latestRow = data?.rows.find(row =>
    row.teamName === data.player.latestTeam && row.seasonName === data.player.latestSeason
  ) ?? data?.rows[0];
  const latestRole = latestRow ? primarySeasonRole(latestRow.positionCounts, latestRow.positionName) : candidate?.latestPosition;
  const detailsRow = selected ?? (data && defaultSeasonRecord(data));
  const roles = Object.entries(detailsRow?.positionCounts ?? {}).filter(([, count]) => count > 0).sort(([, a], [, b]) => b - a);
  const roleTotal = roles.reduce((total, [, count]) => total + count, 0);
  const facts = [
    { label: tr ? 'Sezondaki yaş' : 'Age at season', value: detailsRow?.age },
    { label: tr ? 'Boy' : 'Height', value: detailsRow?.height ? `${detailsRow.height} cm` : null },
    { label: tr ? 'Kilo' : 'Weight', value: detailsRow?.weight ? `${detailsRow.weight} kg` : null },
  ].filter(fact => fact.value != null);
  const groups = aggregate ? seasonMetricGroups(aggregate) : [];
  const activeGroup = groups.find(group => group.key === categoryKey) ?? groups[0];
  const entry =
    aggregate &&
    selected &&
    candidate &&
    aggregate.playerId === candidate.playerId &&
    aggregate.selectedRows.some((row) => row.key === selected.key)
      ? seasonMatchupRow(aggregate, selected, data?.player.imageUrl)
      : null;
  const [matchupAdding,setMatchupAdding]=React.useState(false);
  const matchupAddLock=React.useRef(false);
  const alreadyAdded =
    !!entry && matchup.rows.some((row) => row?.id === entry.id);
  const full = matchup.rows.filter(Boolean).length >= 4;
  const listHeight = Math.min(420, Math.max(180, height * 0.32));
  const [tableWidth, setTableWidth] = React.useState(Math.max(240, width - 68));
  const candidateWidths = [0.38, 0.31, 0.31].map(
    (part) => part * tableWidth,
  );
  const reset = () => {
    searchVersion.current++;
    setQuery("");
    setCountry("");
    setCandidates([]);
    setSearchError("");
    setSearched(false);
    setSearching(false);
    setShowPlanNudge(false);
  };
  const showCandidates = !linkedPlayer || (!rowsLoading && !rowsError && !candidate && !data && candidates.length > 0);
  const showBanner = isFocused && planResolved && plan === "Free" && !tutorial.active && Boolean(candidates.length || (linkedPlayer && data));
  const recordsFiltered = Boolean(season || team || competition);
  return (
    <ScrollView
      ref={pageScroll}
      onLayout={(event) =>
        setTableWidth(Math.max(0, event.nativeEvent.layout.width - 68))
      }
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {ads.fallback}
      <TutorialPageGuide page="seasonData" frame={0} onShow={y => pageScroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true })} />
      {!linkedPlayer && <PortfolioFilters active={Boolean(query || country)} onClear={reset} footer={
        <>
          {!!optionsError && <Status message={optionsError} error retry={() => setRetry(v => v + 1)} />}
          <Pressable testID="season-search" accessibilityRole="button" disabled={searching}
            onPress={search} style={styles.button}>
            {searching && <ActivityIndicator color={ACCENT} />}
            <Text style={styles.green}>{tr ? 'Ara' : 'Search'}</Text>
          </Pressable>
        </>
      }>
        <View style={styles.filterRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.label}>{tr ? 'İsim' : 'Name'}</Text>
            <TextInput testID="season-player-query" value={query} onChangeText={setQuery}
              maxLength={120} placeholder={tr ? 'İsim ara' : 'Search name'} placeholderTextColor={MUTED}
              style={styles.input} returnKeyType="search" onSubmitEditing={search} />
          </View>
          <PortfolioSelectionField testID="season-player-nationality" label={tr ? 'Uyruk' : 'Nationality'}
            placeholder={tr ? 'Uyruk seç' : 'Select nationality'} options={countries}
            single value={country ? [country] : []} onChange={([value]) => setCountry(value ?? '')} />
        </View>
      </PortfolioFilters>}
      {showCandidates && <Frame
        title={tr ? "Eşleşen Oyuncular" : "Matching Players"}
        action={<Text style={styles.green}>{candidates.length}</Text>}
      >
        <Table
          headers={
            tr
              ? ["İsim", "Son Takım", "Veri Aralığı"]
              : ["Name", "Latest Team", "Data Range"]
          }
          widths={candidateWidths}
          height={listHeight}
        >
          {searching ? (
            <Status
              message={tr ? "Oyuncular aranıyor…" : "Searching players…"}
              busy
            />
          ) : searchError ? (
            <Status message={searchError} error retry={search} />
          ) : !searched || query.trim().length < 2 ? (
            <Status
              message={
                tr
                  ? "Arama için en az iki karakter girin."
                  : "Enter at least two characters to search."
              }
            />
          ) : !candidates.length ? (
            <Status
              message={
                tr ? "Eşleşen oyuncu bulunamadı." : "No matching players found."
              }
            />
          ) : (
            candidates.map((item) => (
              <Pressable
                key={item.playerId}
                testID={`season-candidate-${item.playerId}`}
                accessibilityRole="button"
                accessibilityState={{
                  selected: candidate?.playerId === item.playerId,
                }}
                onPress={() => choose(item)}
                style={[
                  styles.tableRow,
                  candidate?.playerId === item.playerId && styles.selected,
                ]}
              >
                {[
                  shortPlayer(item.displayName),
                  shortTeam(item.latestTeam),
                  [shortSeason(item.firstSeason), shortSeason(item.latestSeason)].filter(Boolean).join(" – "),
                ].map((v, i) => (
                  <Text
                    numberOfLines={2}
                    key={i}
                    style={[styles.cell, { width: candidateWidths[i] }]}
                  >
                    {tableCellValue(v)}
                  </Text>
                ))}
              </Pressable>
            ))
          )}
        </Table>
      </Frame>}
      <Frame title={tr ? "Kariyer Geçmişi" : "Career History"}>
        {data ? (
          <PlayerHeading
            name={data.player.displayName}
            imageUrl={data.player.imageUrl}
            detail={[data.player.latestTeam, data.player.latestSeason, latestRole]
              .filter(Boolean).join(' · ')}
          />
        ) : rowsLoading || (linkedPlayer && !searched && !rowsError) ? (
          <Status message={tr ? 'Kariyer geçmişi yükleniyor…' : 'Loading career history…'} busy />
        ) : rowsError ? (
          <Status message={rowsError} error retry={candidate || linkedPlayer ? () => {
            if (candidate) {
              void choose(candidate);
            } else if (linkedPlayer) {
              handledHistory.current = undefined;
              setHistoryRetry(value => value + 1);
            }
          } : undefined} />
        ) : (
          <Status message={linkedPlayer && !candidates.length
            ? (tr ? 'Bu oyuncunun kariyer kaydı bulunamadı.' : 'No career records found for this player.')
            : (tr ? 'Kariyer geçmişini görmek için bir oyuncu seçin.' : 'Select a player to view career history.')} />
        )}
      </Frame>
      {showBanner && <InlineBannerSlot canLoad tr={tr} onClose={() => setBannerPrompt(true)} />}
      <BannerAdFreePrompt visible={showBanner && bannerPrompt} tr={tr} onClose={() => setBannerPrompt(false)} />
      <TutorialPageGuide page="seasonData" frame={1} onShow={y => pageScroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true })} />
      {data && <Frame
        title={tr ? 'Sezon Kayıtları' : 'Season Records'}
        action={<Pressable
          testID="career-record-filters"
          accessibilityRole="button"
          accessibilityState={{ expanded: filtersOpen }}
          onPress={() => setFiltersOpen(open => !open)}
          style={[styles.outlineButton, recordsFiltered && styles.activeControl]}
        >
          <Text style={recordsFiltered ? styles.green : styles.text}>{tr ? 'Filtreler' : 'Filters'}</Text>
        </Pressable>}
      >
        <View style={styles.stack}>
          {filtersOpen && <View style={styles.stack}>
            <View style={styles.filterRow}>
              <Choice label={tr ? 'Tüm sezonlar' : 'All seasons'} value={season} options={unique(data.rows, 'seasonName')} onChange={setSeason} />
              <Choice label={tr ? 'Tüm takımlar' : 'All teams'} value={team} options={unique(data.rows, 'teamName')} onChange={setTeam} />
            </View>
            <Choice label={tr ? 'Tüm organizasyonlar' : 'All competitions'} value={competition} options={unique(data.rows, 'leagueName')} onChange={setCompetition} />
          </View>}
          {recordsBySeason.size > 0 ? (
            <ScrollView style={[styles.table, { maxHeight: listHeight }]} nestedScrollEnabled>
              {[...recordsBySeason].map(([name, rows]) => (
                <View key={name}>
                  <Text accessibilityRole="header" style={styles.seasonHeading}>{tableCellValue(name)}</Text>
                  {rows.map(row => {
                    const checked = selected?.key === row.key;
                    return (
                      <Pressable
                        key={row.key}
                        testID={`season-row-${row.key}`}
                        accessibilityRole="radio"
                        accessibilityState={{ checked }}
                        onPress={() => void selectCareerRow(row)}
                        style={[styles.record, checked && styles.activeRecord]}
                      >
                        <CareerCrest uri={sportmonksTeamImage(row.teamId)} size={28} testID={`career-team-crest-${row.key}`} />
                        <View style={styles.recordIdentity}>
                          <Text style={styles.recordTeam}>{row.teamName}</Text>
                          <View style={styles.recordContext}>
                            <CareerCrest
                              uri={cleanImageUrl(row.leagueImagePath)}
                              fallbackUri={sportmonksLeagueImage(row.leagueId)}
                              size={15}
                              kind="league"
                              testID={`career-league-crest-${row.key}`}
                            />
                            <Text style={[styles.muted, styles.recordContextText]}>{[row.leagueName, row.country].filter(Boolean).join(' · ')}</Text>
                          </View>
                        </View>
                        <Text style={[styles.recordMatches, checked && styles.green]}>{row.matchCount} {tr ? 'maç' : 'matches'}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
          ) : (
            <Status message={tr ? 'Sezon kaydı bulunamadı.' : 'No season records found.'} />
          )}
        </View>
      </Frame>}
      <TutorialPageGuide page="seasonData" frame={2} onShow={y => pageScroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true })} />
      {data && <Frame
        title={
          tr ? "Sezon İstatistikleri" : "Season Statistics"
        }
        action={entry && !aggregateLoading && !aggregateError ? (
            <Pressable
              testID="season-add-matchup"
              accessibilityRole="button"
              disabled={matchupAdding || (!full && (alreadyAdded || ads.busy))}
              onPress={async () => {
                if(full){nav.navigate('Matchup');return;}
                if (!entry || alreadyAdded || ads.busy || matchupAddLock.current) return;
                matchupAddLock.current=true;setMatchupAdding(true);
                try {
                  let added=false;
                  await ads.run('seasonMatchupAdd', () => { matchup.add(entry);added=true; });
                  if(added && matchup.rows.filter(Boolean).length===3)nav.navigate('Matchup');
                } catch (error) {
                  Alert.alert(tr ? 'Ekleme hatası' : 'Could not add to matchup', String(error));
                } finally {matchupAddLock.current=false;setMatchupAdding(false);}
              }}
              style={[
                styles.button,
                {flex:0,paddingHorizontal:10},
                (matchupAdding || (!full && (alreadyAdded || ads.busy))) && { opacity: 0.45 },
              ]}
            >
              {matchupAdding && <ActivityIndicator size="small" color={ACCENT} />}
              <Text style={[styles.green,{fontSize:12}]} numberOfLines={1}>
                {matchupAdding?(tr?'Ekleniyor…':'Adding…'):alreadyAdded && !full ? (tr?'Eklendi':'Added') : (tr?'Eşleşme':'Matchup')}
              </Text>
            </Pressable>
        ) : undefined}
      >
        {entry && (matchupAdding || alreadyAdded) && <Text accessibilityLiveRegion="polite" style={{color:ACCENT,fontSize:12,lineHeight:18,marginBottom:12}}>{matchupAdding?(tr?'Eşleşmeye ekleniyor…':'Adding to matchup…'):(tr?'Eşleşmeye eklendi.':'Added to matchup.')}</Text>}
        {selected && <View style={styles.selectedSeason} testID="career-selected-season">
          <View style={styles.recordIdentity}>
            <Text style={styles.recordTeam}>{selected.leagueName}</Text>
            <Text style={styles.muted}>{[selected.teamName, selected.seasonName].filter(Boolean).join(' · ')}</Text>
            <Text style={styles.recordMatches}>{selected.matchCount} {tr ? 'maç' : 'matches'}</Text>
          </View>
          <Pressable
            testID="career-clear-season-selection"
            accessibilityRole="button"
            onPress={() => void selectCareerRow(null)}
            style={styles.outlineButton}
          >
            <Text style={styles.muted}>{tr ? 'Seçimi temizle' : 'Clear selection'}</Text>
          </Pressable>
        </View>}
        {!selected ? (
          <Status
            message={
              tr
                ? "İstatistikleri görmek için bir sezon kaydı seçin."
                : "Select one season record to view statistics."
            }
          />
        ) : aggregateLoading ? (
          <Status
            message={
              tr
                ? "Sezon istatistikleri hesaplanıyor…"
                : "Calculating season statistics…"
            }
            busy
          />
        ) : aggregateError ? (
          <Status
            message={aggregateError}
            error
            retry={() => setRetry((v) => v + 1)}
          />
        ) : aggregate && entry ? (
          <View style={styles.stack}>
            {!!groups.length && <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" contentContainerStyle={styles.metricTabs}>
              {groups.map(group => {
                const active = group.key === activeGroup?.key;
                return (
                  <Pressable key={group.key} testID={`career-metric-tab-${group.key}`}
                    accessibilityRole="tab" accessibilityState={{ selected: active }}
                    onPress={() => setCategoryKey(group.key)}
                    style={[styles.outlineButton, active && styles.activeControl]}>
                    <Text style={active ? styles.green : styles.text}>
                      {careerMetricTitle(group.key, tr)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>}
            <ComparisonUnitSwitch
              workspace
              value={unit}
              onChange={setUnit}
              allowTotal
              tr={tr}
            />

            {activeGroup && <SeasonMetricCategory key={`${selected.key}:${activeGroup.key}`} group={activeGroup} aggregate={aggregate} player={entry.player} unit={unit} />}
            {!groups.length && (
              <Status
                message={
                  tr
                    ? "Bu kayıtta gösterilebilir metrik yok."
                    : "No available metrics for this record."
                }
              />
            )}
          </View>
        ) : null}
      </Frame>}
      {detailsRow && (roles.length > 0 || facts.length > 0) && <Frame
        title={tr ? 'Oyuncu Detayları' : 'Player Details'}
        action={<Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: detailsOpen }}
          onPress={() => setDetailsOpen(open => !open)}
          style={styles.outlineButton}
        >
          <Text style={styles.text}>{detailsOpen ? (tr ? 'Gizle' : 'Hide') : (tr ? 'Göster' : 'Show')}</Text>
        </Pressable>}
      >
        <View style={styles.recordContext}>
          <CareerCrest uri={sportmonksTeamImage(detailsRow.teamId)} size={22} testID="career-details-team-crest" />
          <Text style={[styles.muted, styles.recordContextText]}>{[detailsRow.seasonName, detailsRow.teamName].filter(Boolean).join(' · ')}</Text>
        </View>
        {detailsOpen && <View style={styles.details}>
          <View style={styles.roles}>
            {roles.map(([role, count]) => <Text key={role} style={styles.role}>{role} · {Math.round(count * 100 / roleTotal)}%</Text>)}
            {facts.map(({ label, value }) => <Text key={label} style={styles.role}>{label} · {value}</Text>)}
          </View>
        </View>}
      </Frame>}
      {showPlanNudge && plan === "Free" && selected ? (
        <PlanDiscoveryNudge
          containerStyle={{ marginTop: 0 }}
          onClose={() => setShowPlanNudge(false)}
          onOpenPlans={() => nav.navigate("ManagePlan")}
        />
      ) : null}
    </ScrollView>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {JADE: ACCENT, BG, PANEL, CARD, CONTROL_LINE, SELECTED, TEXT, MUTED, LINE, DANGER, FRAME_TITLE, FRAME_HEADING, FRAME_STRIPE, themeColor} = colors;
  const poolTableStyles = __getThemed_poolTableStyles(colors);
  const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG },
  content: { padding: 16, gap: 18, paddingBottom: 32 },
  outlineButton: { minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderColor: CONTROL_LINE, justifyContent: 'center', backgroundColor: CARD },
  activeControl: { borderColor: ACCENT, backgroundColor: SELECTED },
  metricTabs: { gap: 6 },
  details: { marginTop: 12 },
  playerHeading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  playerPhoto: { width: 48, height: 48, borderWidth: 1, borderColor: LINE, backgroundColor: CARD },
  playerInitials: { alignItems: 'center', justifyContent: 'center' },
  seasonHeading: { color: TEXT, fontSize: 12, fontWeight: '700', backgroundColor: colors.TABLE_HEADER, paddingHorizontal: 12, paddingVertical: 9 },
  record: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 10, paddingVertical: 9, borderTopWidth: 1, borderTopColor: LINE, borderLeftWidth: 2, borderLeftColor: 'transparent' },
  activeRecord: { backgroundColor: SELECTED, borderLeftColor: ACCENT },
  recordIdentity: { flex: 1, minWidth: 0, gap: 3 },
  recordContext: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  recordContextText: { flexShrink: 1 },
  leagueCrest: { backgroundColor: '#F3F6F7', borderWidth: 1, borderColor: '#F3F6F7', borderRadius: 2 },
  recordTeam: { color: TEXT, fontSize: 14, fontWeight: '600' },
  recordMatches: { color: MUTED, fontSize: 12, fontVariant: ['tabular-nums'] },
  selectedSeason: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: CARD, borderColor: LINE, borderWidth: 1, padding: 12, marginBottom: 12 },
  sectionTitle: { flex: 1, color: TEXT, fontSize: 17, fontWeight: '600' },
  panel: {
    backgroundColor: PANEL,
    borderColor: LINE,
    borderWidth: 1,
    borderRadius: 0,
    padding: 16,
  },
  stack: { gap: 12 },
  filterRow: { flexDirection: "row", gap: 10 },
  text: { color: TEXT, fontSize: 13 },
  green: { color: ACCENT, fontWeight: "800" },
  muted: { color: MUTED, fontSize: 13 },
  label: { color: MUTED, fontSize: 12, marginBottom: 6 },
  input: {
    borderColor: CONTROL_LINE,
    borderWidth: 1,
    borderRadius: 4,
    backgroundColor: CARD,
    color: TEXT,
    minHeight: 44,
    padding: 10,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderColor: LINE,
    borderWidth: 1,
    borderRadius: 4,
    backgroundColor: CARD,
    minHeight: 44,
    padding: 10,
  },
  button: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: SELECTED,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  status: {
    padding: 18,
    minHeight: 90,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  table: poolTableStyles.table,
  tableRow: poolTableStyles.row,
  tableHeader: poolTableStyles.header,
  tableHeaderCell: {
    minWidth: 0,
    paddingHorizontal: 3,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  tableHeaderSeparator: { borderLeftWidth: 1, borderLeftColor: LINE },
  tableHeaderText: { ...poolTableStyles.headerText, fontSize: 10.5, textAlign: "center" },
  cell: poolTableStyles.cell,
  selected: poolTableStyles.selected,
  playerName: { fontSize: 18, fontWeight: "800", color: TEXT },
  roles: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  role: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    color: MUTED,
    borderWidth: 1,
    borderColor: LINE,
    fontSize: 12,
    fontWeight: "700",
  },
  radio: {
    width: 15,
    height: 15,
    borderWidth: 1,
    borderColor: MUTED,
    borderRadius: 9,
  },
  category: {
    padding: 12,
    backgroundColor: SELECTED,
    color: ACCENT,
    fontSize: 14,
    fontWeight: "800",
  },
  metricRow: {
    flexDirection: "row",
    gap: 12,
    padding: 12,
    borderTopWidth: 1,
    borderColor: LINE,
  },
  overlay: {
    flex: 1,
    backgroundColor: themeColor("rgba(0,0,0,.75)", 'surface'),
    justifyContent: "center",
    padding: 20,
  },
  modal: {
    backgroundColor: PANEL,
    borderRadius: 0,
    borderWidth: 1,
    borderColor: LINE,
    padding: 16,
    gap: 12,
    maxHeight: "85%",
  },
  option: {
    minHeight: 44,
    padding: 12,
    flexDirection: "row",
    gap: 10,
    borderBottomWidth: 1,
    borderColor: LINE,
  },
});
  return {ACCENT, BG, PANEL, CARD, TEXT, MUTED, LINE, DANGER, FRAME_TITLE, FRAME_HEADING, FRAME_STRIPE, poolTableStyles, styles, themeColor};
});
