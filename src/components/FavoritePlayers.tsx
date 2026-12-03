import { tableCellValue } from '@/utils/tableCellValue';
import WorkspaceSourceActions from '@/components/WorkspaceSourceActions';
import { isAdFlowCancelled } from '@/ads/presentation';
import { useWorkspaceActionAd } from '@/ads/useWorkspaceActionAd';
import { useMatchup } from '@/context/MatchupContext';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { portfolioViewportHeight } from '@/utils/portfolioLayout';
import { playerNameMatchesSearch } from '@/utils/searchSuggestions';

import { useFocusEffect,useNavigation } from '@react-navigation/native';
import { Database,Gem,Network,UserRound,UserX } from 'lucide-react-native';
import React,{ useEffect,useMemo,useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
ActivityIndicator,
Alert,

Platform,
Pressable,
ScrollView,
StyleSheet,
Text,
TextInput,
useWindowDimensions,
View,
} from 'react-native';


import { PlusProUpsellScreen } from '@/ads/PlusProUpsellScreen';
import { normalizePlayerContract,type PlayerContract } from '@/utils/playerContract';
import { matchesPortfolioFilters,type PortfolioFacetPlayer,type PortfolioFilters } from '@/utils/portfolioFilters';
import { portfolioTeamShortName } from '@/utils/portfolioTeamShortName';
import {
incrementPortfolioLineupLaunchCount,
incrementReportActionCount,
shouldShowPortfolioLineupInterstitial,
shouldShowReportActionInterstitial,
} from '../ads/adGating';
import { showInterstitialAndWaitSafely } from '../ads/interstitial';
import PlayerCard from '../components/PlayerCard';
import PortfolioCardModal from './PortfolioCardModal';
import { countryToCode2 } from '../constants/countries';
import {
deleteFavoritePlayer,
getFavoritePlayers,
getFavoriteScoutingReportSection,
getScoutingReport,
ROLE_PICKER_ORDER,
rolePickerCode,
type FavoritePlayer,
type Plan,
type ScoutingReportResponse,
} from '../services/api';
import type { PlayerData } from '../types';
import LineUp from './LineUp';
import ScoutingReport from './ScoutingReport';
import { TutorialHint,type ProfileTutorialStep } from './Tutorial';

type PlayerRow = PlayerContract & {
  reportStats?: PlayerData['stats'];
  positionCounts?: Record<string, number>;
  positionCountTotal?: number;
  positionNamesSeen?: string[];
  matchCount?: number;
  sportmonksId?: number;
  teamId?: number;
  leagueId?: number;
  playerId?: string;
  id: string;
  name: string;
  imageUrl?: string;
  nationality?: string;
  age?: number;
  rolesShort: string[];
  potential?: number;
  form?: number;
  gender?: string;
  team?: string;
  league?: string;
  height?: number;
  weight?: number;
};

const ALL_ROLE_SHORTS = ROLE_PICKER_ORDER;

function roleMatchesSelection(playerRoles: string[], selectedRole: string) {
  return playerRoles.includes(selectedRole);
}

const ROW_HEIGHT = 48;
const COL = {
  name: 1.0,
  nat: 0.7,
  team: 0.85,
  age: 0.6,
  roles: 0.7,
} as const;

type SortKey = 'name' | 'nationality' | 'team' | 'age' | 'roles';
type SortDir = 'asc' | 'desc';

function hasAbbreviation(token: string) {
  return /[.]/.test(token);
}

function portfolioDisplayName(full: string): string {
  const parts = (full || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  const lastName = parts.filter((part) => !hasAbbreviation(part)).at(-1) || parts.at(-1) || parts[0];
  return lastName.length > 8 ? parts[0] : lastName;
}

function missingRank(value: unknown): 0 | 1 {
  if (value === null || value === undefined) return 1;
  if (typeof value === 'string' && !value.trim()) return 1;
  if (typeof value === 'number' && !Number.isFinite(value)) return 1;
  return 0;
}

function compareWithMissingLast<T>(
  aValue: T,
  bValue: T,
  dir: number,
  comparePresent: (a: NonNullable<T>, b: NonNullable<T>) => number,
) {
  const aMissing = missingRank(aValue);
  const bMissing = missingRank(bValue);
  if (aMissing !== bMissing) return aMissing - bMissing;
  if (aMissing) return 0;
  return comparePresent(aValue as NonNullable<T>, bValue as NonNullable<T>) * dir;
}

function isLamineYamalName(name: string) {
  return name
    .toLocaleLowerCase('en-US')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .includes('lamine yamal');
}

function normalizeSearchText(value?: string | null) {
  const folded = String(value || '')
    .trim()
    .replace(/[ıİ]/g, (char) => (char === 'ı' ? 'i' : 'I'))
    .replace(/[áàâäãåāăą]/gi, 'a')
    .replace(/[éèêëēĕėęě]/gi, 'e')
    .replace(/[íìîïīĭį]/gi, 'i')
    .replace(/[óòôöõøōŏő]/gi, 'o')
    .replace(/[úùûüūŭůűų]/gi, 'u')
    .replace(/[ñń]/gi, 'n')
    .replace(/[ćčç]/gi, 'c')
    .replace(/[ğ]/gi, 'g')
    .replace(/[ł]/gi, 'l')
    .replace(/[ř]/gi, 'r')
    .replace(/[śšş]/gi, 's')
    .replace(/[ýÿ]/gi, 'y')
    .replace(/[žźż]/gi, 'z')
    .replace(/æ/gi, 'ae')
    .replace(/œ/gi, 'oe')
    .replace(/ß/g, 'ss');

  return folded
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function searchIncludes(value: string | undefined, query: string) {
  const normalizedQuery = normalizeSearchText(query);
  return !normalizedQuery || normalizeSearchText(value).includes(normalizedQuery);
}

type FavoritePlayersProps = {
  workspaceFilters?: PortfolioFilters;
  onSavedPlayersChange?: (players: PortfolioFacetPlayer[]) => void;
  plan?: Plan;
  profileTutorialStep?: ProfileTutorialStep | null;
  onProfileTutorialNext?: () => void;
  onProfileTutorialSkip?: () => void;
};

export default function FavoritePlayers({
  workspaceFilters,
  onSavedPlayersChange,
  plan = 'Free',
  profileTutorialStep = null,
  onProfileTutorialNext,
  onProfileTutorialSkip,
}: FavoritePlayersProps) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, MUTED, DANGER, ACCENT, TEXT, DANGER_DARK} = themed;

  const { t } = useTranslation();
  const { height: windowHeight } = useWindowDimensions();
  const tableViewportHeight = workspaceFilters ? portfolioViewportHeight(windowHeight) : ROW_HEIGHT * 5 + 2;
  const tutorialLocked =
    profileTutorialStep === 'watchlist' ||
    profileTutorialStep === 'report' ||
    profileTutorialStep === 'filters' ||
    profileTutorialStep === 'lineup' ||
    profileTutorialStep === 'lineupModal';
  const canPressTutorialLineup = profileTutorialStep === 'lineup';

  const [rows, setRows] = useState<PlayerRow[]>([]);
  React.useEffect(() => { onSavedPlayersChange?.(rows); }, [onSavedPlayersChange, rows]);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const deletingRef = React.useRef(new Set<string>());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const sharedMatchup = useMatchup();
  const matchupAds = useWorkspaceActionAd();
  const matchupFull = sharedMatchup.rows.filter(Boolean).length >= 4;
  const [proUpsellOpen, setProUpsellOpen] = useState(false);
  const [proUpsellSource, setProUpsellSource] = useState<'report' | 'lineup' | null>(null);
  const [lineupOpen, setLineupOpen] = useState(false);

  const navigation = useNavigation<any>();
  const [previewRow, setPreviewRow] = useState<PlayerRow | null>(null);
  const [previewPlayer, setPreviewPlayer] = useState<PlayerData | null>(null);

  const [qName, setQName] = useState('');
  const [genderFilter, setGenderFilter] = useState<'' | 'male' | 'female'>('');
  const [qNat, setQNat] = useState('');
  const [qLeague, setQLeague] = useState('');
  const [qTeam, setQTeam] = useState('');
  const [minAge, setMinAge] = useState<string>('');
  const [maxAge, setMaxAge] = useState<string>('');
  const [minPot, setMinPot] = useState<string>('');
  const [maxPot, setMaxPot] = useState<string>('');
  const [minForm, setMinForm] = useState<string>('');
  const [maxForm, setMaxForm] = useState<string>('');
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);

  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const [scoutOpen, setScoutOpen] = useState(false);
  const [scoutPlayer, setScoutPlayer] = useState<PlayerData | null>(null);
  const [scoutReport, setScoutReport] = useState<ScoutingReportResponse | null>(null);

  // Backend states
  const [processingReports, setProcessingReports] = useState<Set<string>>(new Set());
  const [queuedReportPlayer, setQueuedReportPlayer] = useState<PlayerRow | null>(null);
  const [readyReports, setReadyReports] = useState<Map<string, ScoutingReportResponse>>(new Map());

  // Access states
  // This means: user is allowed to open the report
  // It can happen because:
  // - Pro user
  // - interstitial ad closed
  // - upsell was shown and then closed
  const [reportAccessGranted, setReportAccessGranted] = useState<Set<string>>(new Set());

  // The player currently tied to the ongoing ad / upsell / report flow
  const [activeReportPlayerId, setActiveReportPlayerId] = useState<string | null>(null);

  const favoritesTranslation = React.useRef(t);
  favoritesTranslation.current = t;

  const fetchFavorites = React.useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const favs = await getFavoritePlayers();

      const mapped: PlayerRow[] = favs.map((f: FavoritePlayer) => ({
        id: f.id,
        reportStats: f.reportStats,
        matchCount: f.matchCount,
        positionCounts: f.positionCounts,
        positionCountTotal: f.positionCountTotal,
        positionNamesSeen: f.positionNamesSeen,
        playerId: f.playerId,
        sportmonksId: f.sportmonksId,
        teamId: f.teamId,
        leagueId: f.leagueId,
        imageUrl: f.imageUrl,
        ...normalizePlayerContract(f),
        name: f.name,
        nationality: f.nationality || '',
        age: typeof f.age === 'number' ? f.age : undefined,
        potential: typeof f.potential === 'number' ? f.potential : undefined,
        form: typeof f.form === 'number' ? f.form : undefined,
        rolesShort: Array.from(new Set((f.roles || []).map((role) => rolePickerCode(role)).filter(Boolean))),
        gender: f.gender || undefined,
        team: f.team || undefined,
        league: f.league || undefined,
        height: typeof (f as any).height === 'number' ? (f as any).height : undefined,
        weight: typeof (f as any).weight === 'number' ? (f as any).weight : undefined,
      }));

      setRows(mapped);
    } catch (e: any) {
      setLoadError(String(e?.message || e));
      Alert.alert(favoritesTranslation.current('favoritesError', 'Favorites error'), String(e?.message || e));
    } finally {
      setLoading(false);
    }
  }, []);

  const toPlayerData = (p: PlayerRow): PlayerData => ({
    name: p.name,
    meta: {
      ...normalizePlayerContract(p),
      sportmonksId: p.sportmonksId,
      matchCount: p.matchCount,
      teamId: p.teamId,
      leagueId: p.leagueId,
      imageUrl: p.imageUrl,
      nationality: p.nationality,
      age: p.age,
      roles: p.rolesShort,
      positionCounts: p.positionCounts,
      positionCountTotal: p.positionCountTotal,
      positionNamesSeen: p.positionNamesSeen,
      potential: p.potential,
      form: p.form,
      gender: p.gender,
      team: p.team,
      league: p.league,
      height: p.height,
      weight: p.weight,
    },
    stats: p.reportStats || [],
  });

  useFocusEffect(
    React.useCallback(() => {
      fetchFavorites();
    }, [fetchFavorites])
  );

  const cycleGender = () => {
    setGenderFilter((prev) => (prev === '' ? 'male' : prev === 'male' ? 'female' : ''));
  };

  const renderGenderFilterLabel = () => {
    if (genderFilter === 'male') return t('genderMale', 'Male');
    if (genderFilter === 'female') return t('genderFemale', 'Female');
    return t('phGenderAny', 'Any');
  };

  const toggleRole = (r: string) => {
    setSelectedRoles((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));
  };

  const cycleSort = (key: SortKey) => {
    if (key !== sortKey) {
      setSortKey(key);
      setSortDir('asc');
    } else {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    }
  };

  const filtered = useMemo(() => {
    const minA = minAge ? parseInt(minAge, 10) : undefined;
    const maxA = maxAge ? parseInt(maxAge, 10) : undefined;
    const minP = minPot ? Math.min(100, parseInt(minPot, 10)) : undefined;
    const maxP = maxPot ? Math.min(100, parseInt(maxPot, 10)) : undefined;
    const minF = minForm ? Math.min(100, parseInt(minForm, 10)) : undefined;
    const maxF = maxForm ? Math.min(100, parseInt(maxForm, 10)) : undefined;

    const list = rows.filter((p) => {
      if (workspaceFilters && !matchesPortfolioFilters(p, workspaceFilters)) return false;
      if (!playerNameMatchesSearch(p.name, qName)) return false;
      if (!searchIncludes(p.nationality, qNat)) return false;
      if (!searchIncludes(p.league, qLeague)) return false;
      if (!searchIncludes(p.team, qTeam)) return false;

      if (genderFilter) {
        const g = (p.gender || '').toLowerCase();
        if (g !== genderFilter) return false;
      }

      if (minA !== undefined && (p.age ?? -Infinity) < minA) return false;
      if (maxA !== undefined && (p.age ?? Infinity) > maxA) return false;

      if (minP !== undefined && (p.potential ?? -Infinity) < minP) return false;
      if (maxP !== undefined && (p.potential ?? Infinity) > maxP) return false;

      if (minF !== undefined && (p.form ?? -Infinity) < minF) return false;
      if (maxF !== undefined && (p.form ?? Infinity) > maxF) return false;

      if (
        selectedRoles.length > 0 &&
        !selectedRoles.some((role) => roleMatchesSelection(p.rolesShort, role))
      ) {
        return false;
      }

      return true;
    });

    list.sort((a, b) => {
      const dir = sortDir === 'asc' ? 1 : -1;

      switch (sortKey) {
        case 'name':
          return compareWithMissingLast(a.name, b.name, dir, (av, bv) => av.localeCompare(bv));
        case 'nationality':
          return compareWithMissingLast(a.nationality, b.nationality, dir, (av, bv) => av.localeCompare(bv));
        case 'team':
          return compareWithMissingLast(a.team, b.team, dir, (av, bv) => av.localeCompare(bv));
        case 'age':
          return compareWithMissingLast(a.age, b.age, dir, (av, bv) => av - bv);
        case 'roles': {
          const ar = a.rolesShort[0] ?? '';
          const br = b.rolesShort[0] ?? '';
          return compareWithMissingLast(ar, br, dir, (av, bv) => av.localeCompare(bv));
        }
      }
    });

    return list;
  }, [
    workspaceFilters,
    rows,
    qName,
    qNat,
    qLeague,
    qTeam,
    minAge,
    maxAge,
    minPot,
    maxPot,
    minForm,
    maxForm,
    selectedRoles,
    genderFilter,
    sortKey,
    sortDir,
  ]);
  const tableNeedsInnerScroll = filtered.length * (ROW_HEIGHT + (workspaceFilters ? 4 : 12)) + 8 > tableViewportHeight;

  const clearFilters = () => {
    if (tutorialLocked) return;
    setQName('');
    setGenderFilter('');
    setQNat('');
    setQLeague('');
    setQTeam('');
    setMinAge('');
    setMaxAge('');
    setMinPot('');
    setMaxPot('');
    setMinForm('');
    setMaxForm('');
    setSelectedRoles([]);
  };

  const allowReport = (player: PlayerRow) => {
    setProcessingReports((prev) => {
      const next = new Set(prev);
      next.add(player.id);
      return next;
    });

    setQueuedReportPlayer(player);
  };

  // Opens as soon as access is granted; the durable foundation arrives in place.
  useEffect(() => {
    if (!activeReportPlayerId) return;
    if (!reportAccessGranted.has(activeReportPlayerId)) return;

    const ready = readyReports.get(activeReportPlayerId);
    const player = rows.find((r) => r.id === activeReportPlayerId);
    if (!player) return;

    setScoutPlayer(toPlayerData(player));
    setScoutReport(ready ?? {
      favorite_player_id: player.id,
      status: 'processing',
      content: '',
      content_json: { sections: { analysis: { status: 'processing' } } },
    });
    setPreviewPlayer(null);
    setTimeout(() => setScoutOpen(true), 250);

    setReportAccessGranted((prev) => {
      const next = new Set(prev);
      next.delete(activeReportPlayerId);
      return next;
    });
    setActiveReportPlayerId(null);
  }, [activeReportPlayerId, reportAccessGranted, readyReports, rows]);

  // Polling while backend is still processing
  useEffect(() => {
    if (processingReports.size === 0) return;

    let cancelled = false;

    const interval = setInterval(async () => {
      if (cancelled) return;

      for (const playerId of Array.from(processingReports)) {
        try {
          const row = rows.find((r) => r.id === playerId);
          if (!row) continue;

          const payload = {
            name: row.name,
            gender: row.gender,
            nationality: row.nationality,
            team: row.team,
            age: row.age,
            height: row.height,
            weight: row.weight,
            potential: row.potential,
            form: row.form,
          };

          const res = await getScoutingReport(playerId, payload, true);

          if (res.status === 'ready' && res.content) {
            setReadyReports((prev) => {
              const next = new Map(prev);
              next.set(playerId, res);
              return next;
            });

            setProcessingReports((prev) => {
              const next = new Set(prev);
              next.delete(playerId);
              return next;
            });

            continue;
          }

          if (res.status === 'error' || res.status === 'failed') {
            setProcessingReports((prev) => {
              const next = new Set(prev);
              next.delete(playerId);
              return next;
            });
          }
        } catch {
          // temporary network error: keep polling
        }
      }
    }, 10000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [processingReports, rows]);

  // Initial backend request
  useEffect(() => {
    if (!queuedReportPlayer) return;

    let cancelled = false;

    (async () => {
      const p = queuedReportPlayer;

      try {
        const payload = {
          name: p.name,
          gender: p.gender,
          nationality: p.nationality,
          team: p.team,
          age: p.age,
          height: p.height,
          weight: p.weight,
          potential: p.potential,
          form: p.form,
        };

        const res = await getScoutingReport(p.id, payload, true);
        if (cancelled) return;

        if (res.status === 'ready' || res.status === 'processing') {
          setReadyReports((prev) => {
            const next = new Map(prev);
            next.set(p.id, res);
            return next;
          });
        }

        if (res.status === 'ready' && res.content) {
          setProcessingReports((prev) => {
            const next = new Set(prev);
            next.delete(p.id);
            return next;
          });

          return;
        }

        if (res.status === 'processing') {
          return;
        }

        setProcessingReports((prev) => {
          const next = new Set(prev);
          next.delete(p.id);
          return next;
        });

        if (res.status === 'error' || res.status === 'failed') {
          Alert.alert(
            t('reportFailed', 'Report failed'),
            t('reportFailedBody', 'Could not generate the report. Please try again later.')
          );
        }
      } catch (e: any) {
        if (cancelled) return;

        setProcessingReports((prev) => {
          const next = new Set(prev);
          next.delete(p.id);
          return next;
        });

        Alert.alert(t('reportError', 'Report error'), String(e?.message || e));
      } finally {
        if (!cancelled) {
          setQueuedReportPlayer(null);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [queuedReportPlayer, t]);

  const handleReportPress = async (player: PlayerRow) => {
    if (profileTutorialStep === 'report') {
      if (!isLamineYamalName(player.name)) return;

      try {
        const res = await getScoutingReport(player.id, {
          name: player.name,
          gender: player.gender,
          nationality: player.nationality,
          team: player.team,
          age: player.age,
          height: player.height,
          weight: player.weight,
          potential: player.potential,
          form: player.form,
          tutorial_mode: true,
        });

        if (res.status === 'ready') {
          setScoutPlayer(toPlayerData(player));
          setScoutReport(res);
          setPreviewPlayer(null);
    setTimeout(() => setScoutOpen(true), 250);
        }
      } catch (e: any) {
        Alert.alert(t('reportError', 'Report error'), String(e?.message || e));
      }
      return;
    }

    if (tutorialLocked) return;

    const hasAdFreeAccess = plan !== 'Free';
    const existing = readyReports.get(player.id);
    const grantReportAccessForFreeUser = async () => {
      try {
        const nextCount = await incrementReportActionCount();

        if (shouldShowReportActionInterstitial(nextCount)) {
          if (previewPlayer) { setPreviewPlayer(null); await new Promise<void>(resolve => setTimeout(resolve, 350)); }
          const shown = await showInterstitialAndWaitSafely({ action: 'player_portfolio', isActive: () => navigation.isFocused() });
          if (shown) {
            setReportAccessGranted((prev) => {
              const next = new Set(prev);
              next.add(player.id);
              return next;
            });
            return true;
          }

          setProUpsellSource('report');
          setProUpsellOpen(true);
          return false;
        }

        setReportAccessGranted((prev) => {
          const next = new Set(prev);
          next.add(player.id);
          return next;
        });
        return true;
      } catch (error) {
        if (isAdFlowCancelled(error)) return false;
        setProUpsellSource('report');
        setProUpsellOpen(true);
        return false;
      }
    };

    // Paid plans: cached reports open immediately, free users share the shared every-third report counter.
    if (hasAdFreeAccess && existing) {
      setScoutPlayer(toPlayerData(player));
      setScoutReport(existing);
      setPreviewPlayer(null);
    setTimeout(() => setScoutOpen(true), 250);
      return;
    }

    if (!hasAdFreeAccess && existing) {
      setActiveReportPlayerId(player.id);

      await grantReportAccessForFreeUser();
      return;
    }

    // Already unlocked and ready -> open immediately
    if (reportAccessGranted.has(player.id)) {
      if (existing) {
        setScoutPlayer(toPlayerData(player));
        setScoutReport(existing);
        setPreviewPlayer(null);
    setTimeout(() => setScoutOpen(true), 250);
      }
      return;
    }

    // Already processing this player -> do nothing
    if (processingReports.has(player.id) || queuedReportPlayer?.id === player.id) {
      return;
    }

    // Start backend immediately
    setActiveReportPlayerId(player.id);
    allowReport(player);

    // Paid plans: instant access, no ad
    if (hasAdFreeAccess) {
      setReportAccessGranted((prev) => {
        const next = new Set(prev);
        next.add(player.id);
        return next;
      });
      return;
    }

    // Free: gate every third report action while the backend works.
    await grantReportAccessForFreeUser();
  };

  const handleDelete = async (id: string) => {
    if (tutorialLocked || deletingRef.current.has(id)) return;
    deletingRef.current.add(id);
    setDeletingIds(new Set(deletingRef.current));
    try {
      await deleteFavoritePlayer(id);
      setRows(current => current.filter(player => player.id !== id));
    } catch (e: any) {
      Alert.alert(t('deleteFailed', 'Delete failed'), String(e?.message || e));
    } finally {
      deletingRef.current.delete(id);
      setDeletingIds(new Set(deletingRef.current));
    }
  };

  const confirmDelete = (player: PlayerRow) => {
    if (tutorialLocked || deletingRef.current.has(player.id)) return;
    Alert.alert(
      t('portfolioRemoveTitle', 'Remove from portfolio'),
      t('portfolioRemoveConfirm', 'Remove {{name}} from your portfolio?', { name: player.name }),
      [
        { text: t('portfolioRemoveCancel', 'Cancel'), style: 'cancel' },
        { text: t('portfolioRemoveAction', 'Remove'), style: 'destructive', onPress: () => { void handleDelete(player.id); } },
      ],
    );
  };

  const lineupOpening = React.useRef(false);
  const handleLineupPress = async () => {
    if (lineupOpening.current) return;
    lineupOpening.current = true;
    try {
      if (tutorialLocked && !canPressTutorialLineup) return;
      if (profileTutorialStep === 'lineup') {
        setLineupOpen(true); onProfileTutorialNext?.(); return;
      }
      if (plan !== 'Free') { setLineupOpen(true); return; }
      try {
        const nextCount = await incrementPortfolioLineupLaunchCount();
        if (!shouldShowPortfolioLineupInterstitial(nextCount)) { setLineupOpen(true); return; }
        const shown = await showInterstitialAndWaitSafely({ action: 'portfolio_lineup', isActive: () => navigation.isFocused() });
        if (shown) { if (navigation.isFocused()) setLineupOpen(true); }
        else { setProUpsellSource('lineup'); setProUpsellOpen(true); }
      } catch (error) {
        if (isAdFlowCancelled(error)) return;
        setProUpsellSource('lineup'); setProUpsellOpen(true);
      }
    } finally { lineupOpening.current = false; }
  };

  const renderUnifiedRow = (item: PlayerRow | 'HEADER') => {
    const nameFlex = workspaceFilters ? 1.65 : COL.name;
    const isHeader = item === 'HEADER';
    const pressedStyle = { opacity: 0.9 };
    const chevron = (key: SortKey) => (sortKey === key ? (sortDir === 'asc' ? ' ▲' : ' ▼') : '');
    const canPressTutorialReport =
      !isHeader &&
      profileTutorialStep === 'report' &&
      isLamineYamalName((item as PlayerRow).name);

    const RowInner = (
      <View style={[styles.row, isHeader && styles.clickableHeaderRow, isHeader && workspaceFilters && styles.portfolioTableHeader, { minHeight: ROW_HEIGHT }]}>


        {isHeader ? (
          <Pressable
            onPress={() => cycleSort('name')}
            disabled={tutorialLocked}
            style={({ pressed }) => [
              styles.cell,
              { flex: nameFlex },
              workspaceFilters && styles.portfolioNameInset,
              pressed && pressedStyle,
              !workspaceFilters && sortKey === 'name' && styles.activeHeaderCell,
            ]}
          >
            <Text style={[styles.thText, workspaceFilters && styles.portfolioColumn, { textAlign: 'center' }, workspaceFilters && styles.portfolioNameColumn]}>
              {t('tblName', 'Name')}
              {chevron('name')}
            </Text>
          </Pressable>
        ) : (
          <Text numberOfLines={workspaceFilters ? 2 : 1} style={[styles.td, styles.cell, { flex: nameFlex, textAlign: 'center' }, workspaceFilters && styles.portfolioName]}>
            {workspaceFilters ? (item as PlayerRow).name : portfolioDisplayName((item as PlayerRow).name)}
          </Text>
        )}

        {!workspaceFilters && <View style={styles.vsep} />}

        {isHeader ? (
          <Pressable
            onPress={() => cycleSort('nationality')}
            disabled={tutorialLocked}
            style={({ pressed }) => [
              styles.cell,
              { flex: COL.nat },
              pressed && pressedStyle,
              !workspaceFilters && sortKey === 'nationality' && styles.activeHeaderCell,
            ]}
          >
            <Text style={[styles.thText, workspaceFilters && styles.portfolioColumn, { textAlign: 'center' }]}>
              {workspaceFilters ? t('portfolioCountry', 'Nat.') : t('tblNat', 'Nat.')}
              {chevron('nationality')}
            </Text>
          </Pressable>
        ) : (
          <Text numberOfLines={1} style={[styles.td, styles.cell, { flex: COL.nat, textAlign: 'center' }]}>
            {countryToCode2((item as PlayerRow).nationality)}
          </Text>
        )}

        {!workspaceFilters && <View style={styles.vsep} />}

        {isHeader ? (
          <Pressable
            onPress={() => cycleSort('team')}
            disabled={tutorialLocked}
            style={({ pressed }) => [
              styles.cell,
              { flex: COL.team },
              pressed && pressedStyle,
              !workspaceFilters && sortKey === 'team' && styles.activeHeaderCell,
            ]}
          >
            <Text style={[styles.thText, workspaceFilters && styles.portfolioColumn, { textAlign: 'center' }]}>
              {t('tblTeam', 'Team')}
              {chevron('team')}
            </Text>
          </Pressable>
        ) : (
          <Text numberOfLines={1} accessibilityLabel={(item as PlayerRow).team || undefined} style={[styles.td, styles.cell, { flex: COL.team, textAlign: 'center' }]}>
            {portfolioTeamShortName((item as PlayerRow).team)}
          </Text>
        )}

        {!workspaceFilters && <View style={styles.vsep} />}

        {isHeader ? (
          <Pressable
            onPress={() => cycleSort('age')}
            disabled={tutorialLocked}
            style={({ pressed }) => [
              styles.cell,
              { flex: COL.age },
              pressed && pressedStyle,
              !workspaceFilters && sortKey === 'age' && styles.activeHeaderCell,
            ]}
          >
            <Text style={[styles.thText, workspaceFilters && styles.portfolioColumn, { textAlign: 'center' }]}>
              {t('tblAge', 'Age')}
              {chevron('age')}
            </Text>
          </Pressable>
        ) : (
          <Text style={[styles.td, styles.cell, { flex: COL.age, textAlign: 'center' }]}>
            {tableCellValue((item as PlayerRow).age)}
          </Text>
        )}

        {!workspaceFilters && <View style={styles.vsep} />}

        {isHeader ? (
          <Pressable
            onPress={() => cycleSort('roles')}
            disabled={tutorialLocked}
            style={({ pressed }) => [
              styles.cell,
              { flex: COL.roles },
              pressed && pressedStyle,
              !workspaceFilters && sortKey === 'roles' && styles.activeHeaderCell,
            ]}
          >
            <Text style={[styles.thText, workspaceFilters && styles.portfolioColumn, { textAlign: 'center' }]}>
              {t('tblRoles', 'Role')}
              {chevron('roles')}
            </Text>
          </Pressable>
        ) : (
          <View style={[styles.cell, styles.rolePillGroup, { flex: COL.roles }]}>
            {(() => {
              const playerRoles = ((item as PlayerRow).rolesShort || [])
                .map((role) => role?.trim())
                .filter(Boolean);
              const selectedMatchingRole = selectedRoles.find((role) => playerRoles.includes(role));
              const visibleRole = selectedMatchingRole || playerRoles[0];

              return visibleRole ? (
                <View key={visibleRole} style={workspaceFilters ? undefined : styles.rolePill}>
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.3}
                    style={[styles.rolePillText, workspaceFilters && styles.portfolioAccent]}
                  >
                    {visibleRole}
                  </Text>
                </View>
              ) : null;
            })()}
          </View>
        )}

        {!workspaceFilters && <View style={styles.vsep} />}
        <View style={styles.deleteCell}>
          {isHeader ? (!workspaceFilters && <UserX size={14} color={MUTED} />) : (
            <Pressable
              testID={`portfolio-delete-${(item as PlayerRow).id}`}
              onPress={event => { event.stopPropagation(); confirmDelete(item as PlayerRow); }}
              disabled={tutorialLocked || deletingIds.has((item as PlayerRow).id)}
              accessibilityRole="button"
              accessibilityLabel={t('portfolioRemovePlayer', 'Remove {{name}} from portfolio', { name: (item as PlayerRow).name })}
              accessibilityState={{ disabled: tutorialLocked || deletingIds.has((item as PlayerRow).id), busy: deletingIds.has((item as PlayerRow).id) }}
              style={({ pressed }) => [styles.deleteButton, pressed && styles.deleteButtonPressed, tutorialLocked && styles.rowLocked]}
            >
              {deletingIds.has((item as PlayerRow).id) ? <ActivityIndicator size="small" color={DANGER} /> : <UserX size={workspaceFilters ? 16 : 18} color={workspaceFilters ? styles.portfolioIcon.color : DANGER} strokeWidth={1.7} />}
            </Pressable>
          )}
        </View>
      </View>
    );

    return (
      <View key={isHeader ? 'header' : (item as PlayerRow).id}>
        {isHeader ? (
          RowInner
        ) : (
          <Pressable
            disabled={tutorialLocked && !canPressTutorialReport}
            testID="portfolio-player-preview"
            onPress={() => { setPreviewRow(item as PlayerRow); setPreviewPlayer(toPlayerData(item as PlayerRow)); }}
            style={({ pressed }) => [
              styles.clickableRow,
              workspaceFilters && styles.portfolioRow,
              pressed && !tutorialLocked && styles.clickableRowPressed,
              tutorialLocked && styles.rowLocked,
            ]}
          >
            {RowInner}
          </Pressable>
        )}
        {!workspaceFilters && <View style={styles.clickableRowGap} />}
      </View>
    );
  };

  return (
    <View style={[styles.card, workspaceFilters && styles.portfolioCard]}>
      <View style={[styles.sectionHeader, workspaceFilters && styles.portfolioHeading]}>
        <View style={styles.portfolioHeadingLabel}>
          <Text style={[styles.sectionTitle, workspaceFilters && styles.portfolioTitle]}>
            {workspaceFilters ? t('portfolioSavedPlayers', 'Saved players') : t('squadPortfolio', 'Squad Portfolio')}
          </Text>
          {workspaceFilters && <Text style={styles.portfolioCount}>{filtered.length}</Text>}
        </View>
        <Pressable
          testID="portfolio-build-lineup"
          onPress={handleLineupPress}
          hitSlop={workspaceFilters ? 12 : undefined}
          disabled={tutorialLocked && !canPressTutorialLineup}
          style={({ pressed }) => [
            styles.lineupButton,
            workspaceFilters && styles.portfolioLineup,
            tutorialLocked && !canPressTutorialLineup && styles.lineupButtonDisabled,
            canPressTutorialLineup && styles.lineupButtonTutorial,
            pressed && (!tutorialLocked || canPressTutorialLineup) && styles.lineupButtonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={workspaceFilters ? t('portfolioBuildLineup') : t('openLineup', 'Open lineup')}
        >
          {!workspaceFilters && <View style={styles.lineupButtonIcon}>
            <Network size={16} color={ACCENT} strokeWidth={2.2} />
          </View>}
          <Text style={[styles.lineupButtonText, workspaceFilters && styles.portfolioAccent]}>{workspaceFilters ? t('portfolioBuildLineup') : t('openLineup', 'Lineup')}</Text>
        </Pressable>
      </View>

      {!workspaceFilters && <View style={{ height: 8 }} />}

      <View style={profileTutorialStep === 'lineup' ? styles.profileTutorialHint : undefined}>
        <TutorialHint
          visible={profileTutorialStep === 'lineup'}
          title={t('tutorialProfileLineupTitle', 'Lineup Builder')}
          body={t(
            'tutorialProfileLineupBody',
            'Use Lineup to turn your portfolio into a formation, pick players by position, and check the squad rating.',
          )}
          targetLabel={t('tutorialPressLineup', 'Press Lineup')}
          onSkipAll={onProfileTutorialSkip}
          arrow="none"
          targetArrow="up"
        />
      </View>

      <View style={profileTutorialStep === 'filters' ? styles.profileTutorialHint : undefined}>
        <TutorialHint
          visible={profileTutorialStep === 'filters'}
          title={t('tutorialProfileFiltersTitle', 'Portfolio filters')}
          body={t(
            'tutorialProfileFiltersBody',
            'This is the area where you can filter your portfolio by player details and scouting values.',
          )}
          actionLabel={t('next', 'Next')}
          onAction={onProfileTutorialNext}
          onSkipAll={onProfileTutorialSkip}
          arrow="none"
        />
      </View>

      {!workspaceFilters && <>
      <View style={styles.filters}>
        <View style={styles.filterCol}>
          <Text style={styles.filterLabel}>{t('fltName', 'Name')}</Text>
          <TextInput
            value={qName}
            onChangeText={setQName}
            editable={!tutorialLocked}
            placeholder={t('phSearchName', 'Search name')}
            placeholderTextColor={MUTED}
            style={styles.input}
          />
        </View>

        <View style={styles.filterCol}>
          <Text style={styles.filterLabel}>{t('fltGender', 'Gender')}</Text>
          <Pressable
            onPress={cycleGender}
            disabled={tutorialLocked}
            style={({ pressed }) => [styles.input, { justifyContent: 'center' }, pressed && { opacity: 0.9 }]}
            accessibilityLabel={t('fltGender', 'Gender')}
          >
            <Text style={{ color: genderFilter ? TEXT : MUTED, fontSize: 14 }}>{renderGenderFilterLabel()}</Text>
          </Pressable>
        </View>

        <View style={styles.filterCol}>
          <Text style={styles.filterLabel}>{t('fltNationality', 'Nationality')}</Text>
          <TextInput
            value={qNat}
            onChangeText={setQNat}
            editable={!tutorialLocked}
            placeholder={t('phSearchNationality', 'Search nationality')}
            placeholderTextColor={MUTED}
            style={styles.input}
          />
        </View>

        <View style={styles.filterCol}>
          <Text style={styles.filterLabel}>{t('fltLeague', 'League')}</Text>
          <TextInput
            value={qLeague}
            onChangeText={setQLeague}
            editable={!tutorialLocked}
            placeholder={t('phSearchLeague', 'Search league')}
            placeholderTextColor={MUTED}
            style={styles.input}
          />
        </View>

        <View style={styles.filterCol}>
          <Text style={styles.filterLabel}>{t('fltTeam', 'Team')}</Text>
          <TextInput
            value={qTeam}
            onChangeText={setQTeam}
            editable={!tutorialLocked}
            placeholder={t('phSearchTeam', 'Search team')}
            placeholderTextColor={MUTED}
            style={styles.input}
          />
        </View>

        <View style={styles.filterCol}>
          <Text style={styles.filterLabel}>{t('fltAge', 'Age (min / max)')}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={minAge}
              onChangeText={(t_) => setMinAge(t_.replace(/[^\d]/g, ''))}
              editable={!tutorialLocked}
              keyboardType="numeric"
              placeholder={t('phMin', 'min')}
              placeholderTextColor={MUTED}
              style={[styles.input, { flex: 1 }]}
            />
            <TextInput
              value={maxAge}
              onChangeText={(t_) => setMaxAge(t_.replace(/[^\d]/g, ''))}
              editable={!tutorialLocked}
              keyboardType="numeric"
              placeholder={t('phMax', 'max')}
              placeholderTextColor={MUTED}
              style={[styles.input, { flex: 1 }]}
            />
          </View>
        </View>

        <View style={styles.filterCol}>
          <Text style={styles.filterLabel}>{t('fltPotential', 'Potential (min / max)')}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={minPot}
              onChangeText={(t_) => setMinPot(t_.replace(/[^\d]/g, '').slice(0, 3))}
              editable={!tutorialLocked}
              keyboardType="numeric"
              placeholder={t('phMin', 'min')}
              placeholderTextColor={MUTED}
              style={[styles.input, { flex: 1 }]}
            />
            <TextInput
              value={maxPot}
              onChangeText={(t_) => setMaxPot(t_.replace(/[^\d]/g, '').slice(0, 3))}
              editable={!tutorialLocked}
              keyboardType="numeric"
              placeholder={t('phMax', 'max')}
              placeholderTextColor={MUTED}
              style={[styles.input, { flex: 1 }]}
            />
          </View>
        </View>

        <View style={styles.filterCol}>
          <Text style={styles.filterLabel}>{t('fltForm', 'Form (min / max)')}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={minForm}
              onChangeText={(t_) => setMinForm(t_.replace(/[^\d]/g, '').slice(0, 3))}
              editable={!tutorialLocked}
              keyboardType="numeric"
              placeholder={t('phMin', 'min')}
              placeholderTextColor={MUTED}
              style={[styles.input, { flex: 1 }]}
            />
            <TextInput
              value={maxForm}
              onChangeText={(t_) => setMaxForm(t_.replace(/[^\d]/g, '').slice(0, 3))}
              editable={!tutorialLocked}
              keyboardType="numeric"
              placeholder={t('phMax', 'max')}
              placeholderTextColor={MUTED}
              style={[styles.input, { flex: 1 }]}
            />
          </View>
        </View>

      </View>

      <View style={styles.rolesWrap}>
        {ALL_ROLE_SHORTS.map((r) => {
          const active = selectedRoles.includes(r);
          return (
            <Pressable
              key={r}
              onPress={() => toggleRole(r)}
              disabled={tutorialLocked}
              style={[styles.chip, active ? styles.chipActive : styles.chipInactive]}
              accessibilityLabel={`${t('role', 'Role')} ${r}`}
            >
              <Text style={active ? styles.chipTextActive : styles.chipTextInactive}>{r}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ alignItems: 'center' }}>
        <Pressable
          onPress={clearFilters}
          disabled={tutorialLocked}
          style={({ pressed }) => [{ paddingVertical: 8, paddingHorizontal: 12, opacity: pressed ? 0.8 : 1 }]}
          accessibilityLabel={t('clearFilters', 'Clear filters')}
        >
          <Text style={{ color: DANGER_DARK }}>{t('clearFilters', 'Clear filters')}</Text>
        </Pressable>
      </View>

      </>}
      <View style={profileTutorialStep === 'watchlist' ? styles.profileTutorialHint : undefined}>
        <TutorialHint
          visible={profileTutorialStep === 'watchlist'}
          title={t('tutorialProfileWatchlistTitle', 'Player portfolio')}
          body={t(
            'tutorialProfileWatchlistBody',
            'This is your watchlist. Saved players appear here so you can revisit and evaluate them later.',
          )}
          actionLabel={t('next', 'Next')}
          onAction={onProfileTutorialNext}
          onSkipAll={onProfileTutorialSkip}
          arrow="none"
        />
      </View>

      <View style={profileTutorialStep === 'report' ? styles.profileTutorialHint : undefined}>
        <TutorialHint
          visible={profileTutorialStep === 'report'}
          title={t('tutorialProfileReportTitle', 'Create a scouting report')}
          body={t(
            'tutorialProfileReportBody',
            'Open Lamine Yamal’s row, then tap Scouting report in his player card.',
          )}
          targetLabel={t('tutorialPressYamalReport', 'Open Lamine Yamal’s player card')}
          onSkipAll={onProfileTutorialSkip}
          arrow="none"
          targetArrow="down"
        />
      </View>

      {!loading && !loadError && rows.length === 0 ? <View style={{gap:16,marginTop:10}}>
        <Text style={{color:MUTED,fontSize:14,lineHeight:21}}>{t('portfolioEmptyDiscover', 'Discover players and add the ones you want to follow to your portfolio.')}</Text>
        <WorkspaceSourceActions plain={Boolean(workspaceFilters)} sources={[
          {label:t('tabPlayerPool','Player Pool'),Icon:UserRound,onPress:()=>navigation.navigate('Strategy')},
          {label:t('seasonDataWorkspace','Season Data').replace(/\s+/, '\n'),Icon:Database,onPress:()=>navigation.navigate('SeasonData')},
          {label:'ScoutWise Pro',Icon:Gem,onPress:()=>navigation.navigate('Chat',{screen:'ProHome'})},
        ]}/>
      </View> : <View style={workspaceFilters ? styles.portfolioTable : styles.table}>
        <View style={styles.tableTopBorder} />

        {loadError ? <View style={{ padding: 16, gap: 12 }}><Text style={{ color: MUTED }}>{t('favoritesError', 'Favorites error')}</Text><Pressable accessibilityRole="button" onPress={fetchFavorites}><Text style={{ color: ACCENT }}>{t('portfolioRetry', 'Retry')}</Text></Pressable></View> : loading ? (
          <View style={{ paddingVertical: 16, paddingHorizontal: workspaceFilters ? 16 : 0 }}>
            <Text style={{ color: MUTED }}>{t('loadingFavorites', 'Loading favorites…')}</Text>
          </View>
        ) : (
          <View style={{ width: '100%' }}>
            <View style={!workspaceFilters && styles.tableHeaderWrap}>
              {renderUnifiedRow('HEADER')}
            </View>
            <View style={!workspaceFilters && styles.tableScrollWrap}>
              <ScrollView
                style={{ maxHeight: tableViewportHeight }}
                contentContainerStyle={!workspaceFilters && { paddingRight: 5, paddingVertical: 4 }}
                scrollIndicatorInsets={Platform.OS === 'ios' && !workspaceFilters ? { right: -5 } : undefined}
                nestedScrollEnabled={tableNeedsInnerScroll}
                bounces={false}
                scrollEnabled={tableNeedsInnerScroll}
                showsVerticalScrollIndicator={tableNeedsInnerScroll}
              >
                {filtered.map((item) => renderUnifiedRow(item))}
                {filtered.length === 0 && <Text style={{ color: MUTED, padding: 16, textAlign: 'center' }}>{t('portfolioNoPlayers', 'No saved players match these filters.')}</Text>}
              </ScrollView>
            </View>
          </View>
        )}

        {!workspaceFilters && <View style={styles.tableBottomBorder} />}
      </View>}

      {previewPlayer && (
        <PortfolioCardModal title={t('playerCard', 'Player Card')} onClose={() => setPreviewPlayer(null)}>
          <PlayerCard portfolio onManageMatchup={()=>{setPreviewPlayer(null);navigation.navigate('Matchup');}} player={previewPlayer} titleAlign="left" similarPlayerId={previewRow?.playerId || undefined} similarDisabled={tutorialLocked || matchupAds.busy}
                beforeFindSimilar={async()=>{setPreviewPlayer(null);await new Promise<void>(resolve=>setTimeout(resolve,350));}}
                reportState={previewRow && (processingReports.has(previewRow.id) || queuedReportPlayer?.id === previewRow.id) ? 'loading' : 'idle'}
                onGenerateReport={async () => { if (previewRow) await handleReportPress(previewRow); }}
                matchupDisabled={matchupAds.busy || matchupFull || (!!previewRow && sharedMatchup.rows.some(row => row?.id === previewRow.playerId))}

                onMatchup={tutorialLocked ? undefined : async () => {
                  if (!previewRow || matchupAds.busy || matchupFull || sharedMatchup.rows.some(row => row?.id === previewRow.playerId)) return;
                  if (!previewRow.playerId || !Number.isSafeInteger(previewRow.sportmonksId) || (previewRow.sportmonksId ?? 0) <= 0) { Alert.alert(t('matchupWorkspace'), t('portfolioPlayerUnavailable', 'This saved player could not be matched to the current player pool.')); return; }
                  const entry = {id: previewRow.playerId, player: {...previewPlayer, meta: {...previewPlayer.meta, sportmonksId: previewRow.sportmonksId}}};
                  try {
                    await matchupAds.run('portfolioPlayerMatchupAdd', () => { sharedMatchup.add(entry); });
                    if(sharedMatchup.rows.filter(Boolean).length===3){setPreviewPlayer(null);navigation.navigate('Matchup');}
                  } catch (error) {
                    Alert.alert(t('matchupWorkspace'), String(error));
                  }
                }} />
        </PortfolioCardModal>
      )}

      {matchupAds.fallback}
      <PlusProUpsellScreen
        visible={proUpsellOpen}
        onClose={() => {
          setProUpsellOpen(false);
          const source = proUpsellSource;
          setProUpsellSource(null);
          if (source === 'lineup') setTimeout(() => { if (navigation.isFocused()) setLineupOpen(true); }, 450);

          if (source === 'report' && activeReportPlayerId) {
            setTimeout(() => { if (!navigation.isFocused()) return; setReportAccessGranted((prev) => {
              const next = new Set(prev);
              next.add(activeReportPlayerId);
              return next;
            }); }, 450);
          }
        }}
      />

      <LineUp
        visible={lineupOpen}
        players={rows}
        onClose={() => {
          setLineupOpen(false);
          if (profileTutorialStep === 'lineupModal') {
            onProfileTutorialNext?.();
          }
        }}
        tutorialVisible={profileTutorialStep === 'lineupModal'}
        onTutorialNext={() => {
          setLineupOpen(false);
          onProfileTutorialNext?.();
        }}
        onTutorialSkip={() => {
          setLineupOpen(false);
          onProfileTutorialSkip?.();
        }}
      />

      {scoutOpen && scoutPlayer && scoutReport && (
        <ScoutingReport
          visible={scoutOpen}
          onClose={() => {
            setScoutOpen(false);
            setScoutPlayer(null);
            setScoutReport(null);
            if (profileTutorialStep === 'report') {
              onProfileTutorialNext?.();
            }
          }}
          player={scoutPlayer}
          report={scoutReport}
          plan={plan}
          reloadReport={async()=>{
            const row=rows.find(item=>item.id===scoutReport.favorite_player_id);
            return getScoutingReport(scoutReport.favorite_player_id,row?{name:row.name,gender:row.gender,nationality:row.nationality,team:row.team,age:row.age,height:row.height,weight:row.weight,potential:row.potential,form:row.form}:{},true);
          }}
          loadReportSection={async(section,rewarded)=>{
            const row=rows.find(item=>item.id===scoutReport.favorite_player_id);
            return getFavoriteScoutingReportSection(scoutReport.favorite_player_id,section,row?{name:row.name,gender:row.gender,nationality:row.nationality,team:row.team,age:row.age,height:row.height,weight:row.weight,potential:row.potential,form:row.form}:{},rewarded);
          }}
          onReportUpdate={next=>{
            setScoutReport(next);
            setReadyReports(current=>{const updated=new Map(current);updated.set(next.favorite_player_id,next);return updated;});
          }}
        />
      )}
    </View>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {TEXT, ACCENT, PANEL, CARD, MUTED, LINE, DANGER, DANGER_DARK, JADE, TABLE_HEADER, themeColor} = colors;

  const styles = StyleSheet.create({
  tableHeaderWrap: {
    paddingRight: 5,
  },
  tableScrollWrap: {
    paddingRight: 1,
  },
  tableScroll: {
    marginRight: -1,
  },
  iconCellLeft: { alignItems: 'flex-start', paddingLeft: 0 },
  iconCellRight: { alignItems: 'flex-end', paddingRight: 0 },
  card: {
    backgroundColor: PANEL,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: ACCENT,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 12,
  },
  portfolioCard: { marginHorizontal: 0, marginTop: 0, borderColor: LINE, borderRadius: 0 },
  portfolioHeadingLabel: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  portfolioHeading: { marginBottom: 12 },
  portfolioTable: { marginHorizontal: -16, marginBottom: -16 },
  portfolioName: { textAlign: 'left', paddingLeft: 12, paddingRight: 4, fontSize: 13, fontWeight: '600' },
  portfolioColumn: { color: MUTED, fontWeight: '600' },
  portfolioNameColumn: { textAlign: 'left' },
  portfolioNameInset: { paddingLeft: 12, paddingRight: 4 },
  portfolioCount: { color: MUTED, fontSize: 12, fontVariant: ['tabular-nums'] },
  portfolioIcon: { color: MUTED },
  portfolioAccent: { color: JADE },
  portfolioRow: { borderRadius: 0, borderWidth: 0, borderBottomWidth: 1, borderColor: LINE, backgroundColor: PANEL },
  portfolioTableHeader: { borderRadius: 0, borderWidth: 0, borderBottomWidth: 1, borderColor: LINE, backgroundColor: TABLE_HEADER, paddingHorizontal: 6 },
  portfolioLineup: { minHeight: 44, borderRadius: 0, borderWidth: 0, backgroundColor: 'transparent', paddingHorizontal: 8 },
  portfolioTitle: { flex: 0, flexShrink: 1, color: TEXT, fontSize: 18, fontWeight: '700', letterSpacing: -0.25 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  sectionTitle: { color: ACCENT, fontSize: 16, fontWeight: '700', flex: 1, minWidth: 0 },
  lineupButton: {
    minHeight: 38,
    flexShrink: 0,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ACCENT,
    backgroundColor: themeColor('rgba(22, 163, 74, 0.12)', 'surface'),
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 6,
    paddingRight: 12,
    paddingVertical: 5,
  },
  lineupButtonIcon: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: themeColor('rgba(22, 163, 74, 0.13)', 'surface'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  lineupButtonText: { color: ACCENT, fontSize: 12, fontWeight: '900' },
  lineupButtonDisabled: { opacity: 0.45 },
  lineupButtonPressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
  lineupButtonTutorial: { backgroundColor: themeColor('rgba(22, 163, 74, 0.22)', 'surface') },

  profileTutorialHint: { marginBottom: 12 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  filterCol: { flexBasis: '48%', flexGrow: 1, gap: 6 },
  filterLabel: { color: MUTED, fontSize: 12 },
  input: {
    color: TEXT,
    backgroundColor: CARD,
    borderColor: LINE,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },

  rolesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1 },
  chipActive: { backgroundColor: ACCENT, borderColor: ACCENT },
  chipInactive: { backgroundColor: 'transparent', borderColor: LINE },
  chipTextActive: { color: themeColor(TEXT, 'onAccent'), fontWeight: '700' },
  chipTextInactive: { color: MUTED, fontWeight: '600' },

  table: { marginTop: 10 },
  tableTopBorder: { height: 1, backgroundColor: LINE },
  tableBottomBorder: { height: 1, backgroundColor: LINE },

  row: { width: '100%', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 2 },
  clickableRow: {
    minHeight: ROW_HEIGHT + 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: themeColor('rgba(36, 245, 166, 0.16)', 'border'),
    backgroundColor: themeColor('rgba(22, 163, 74, 0.055)', 'surface'),
    paddingHorizontal: 4,
    overflow: 'hidden',
  },
  clickableHeaderRow: {
    minHeight: ROW_HEIGHT + 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: themeColor('rgba(36, 245, 166, 0.22)', 'border'),
    backgroundColor: themeColor('rgba(22, 163, 74, 0.09)', 'surface'),
    paddingHorizontal: 4,
    overflow: 'hidden',
  },
  activeHeaderCell: {
    backgroundColor: themeColor('rgba(36, 245, 166, 0.14)', 'surface'),
  },
  clickableRowPressed: {
    transform: [{ scale: 0.992 }],
    backgroundColor: themeColor('rgba(22, 163, 74, 0.12)', 'surface'),
    borderColor: themeColor('rgba(36, 245, 166, 0.42)', 'border'),
  },
  clickableRowGap: { height: 8 },
  rowLocked: { opacity: 0.62 },
  hsepThick: { height: 2, backgroundColor: LINE },

  cell: { minWidth: 0, paddingVertical: 10, justifyContent: 'center' },
  thText: { color: TEXT, fontSize: 11, lineHeight: 14, fontWeight: '800' },
  td: { minWidth: 0, color: TEXT, flex: 1, fontSize: 11.5 },
  rolePillGroup: {
    minWidth: 0,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 0,
  },
  rolePill: {
    minWidth: 30,
    maxWidth: 46,
    flexShrink: 1,
    minHeight: 26,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: themeColor('rgba(36, 245, 166, 0.22)', 'border'),
    backgroundColor: themeColor('rgba(22, 163, 74, 0.13)', 'surface'),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 7,
  },
  rolePillText: {
    minWidth: 0,
    color: ACCENT,
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 15,
    textAlign: 'center',
    includeFontPadding: false,
  },

  deleteCell: { width: 32, alignItems: 'center', justifyContent: 'center' },
  deleteButton: { width: 32, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  deleteButtonPressed: { backgroundColor: themeColor('rgba(248,113,113,0.2)', 'surface') },
  vsep: { width: 1, alignSelf: 'stretch', backgroundColor: LINE, opacity: 0.9 },


});
  return {TEXT, ACCENT, PANEL, CARD, MUTED, LINE, DANGER, DANGER_DARK, styles, themeColor};
});
