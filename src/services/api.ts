import { type PlayerContract, normalizePlayerContract } from '@/utils/playerContract';
import { API_BASE_URL, ENDPOINTS } from '@/config';
import type { ChatMessage } from '@/types';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { cleanImageUrl, sportmonksLeagueImage, sportmonksTeamImage } from '@/utils/sportmonksImages';

function url(path: string) {
  return `${API_BASE_URL}${path}`;
}

export async function healthcheck(): Promise<boolean> {
  try {
    const res = await fetch(url(ENDPOINTS.health));
    return res.ok;
  } catch {
    return false;
  }
}

// Build the "message" from the last user message.
function extractMessage(messages: Array<Pick<ChatMessage, 'role' | 'content'>>): string {
  const lastUser = [...messages].reverse().find(m => m.role === 'user');
  return lastUser?.content ?? '';
}

/** --- Frontend-facing data types (you can move these to @/types later) --- */
export type PlayerStat = import('@/types').PlayerStat;
export type PlayerMeta = PlayerContract & {
  sportmonksId?: number;
  teamId?: number;
  leagueId?: number;
  imageUrl?: string;
  teamLogoUrl?: string;
  leagueLogoUrl?: string;
  contractTeamLogoUrl?: string;
  playerCount?: number;
  teamCount?: number;
  matchCount?: number;
  comparisonSources?: {competition:string;leagueShortCode?:string;team:string}[];
  leagueFilters?: { leagues: string[]; countries: string[]; positions: string[] };
  nationality?: string;
  age?: number;
  roles?: string[];
  positionCounts?: Record<string, number>;
  positionCountTotal?: number;
  positionNamesSeen?: string[];
  primaryPositionCode?: string;
  potential?: number;
  form?: number;
  gender?: string;
  height?: number;
  weight?: number;
  team?: string;
  league?: string;
};
export type PlayerData = { entityType?: 'player' | 'league' | 'season'; name: string; meta?: PlayerMeta; stats: PlayerStat[] };
export type ChatData = { players: PlayerData[] };


export type ResponsePart =
  | { type: 'text'; html?: never; src?: never }
  | { type: 'html'; html: string; src?: never }
  | { type: 'image'; src: string; html?: never };

export type ChatBackendResponse = {
  freeChatMessagesRemaining?: number | null;
  response: string;
  data?: ChatData;                // <-- numbers-only payload for frontend tables/plots
  response_parts?: ResponsePart[]; // optional: if you still split narrative into chunks
};

// --- add under other exported types ---
export type Plan = 'Free' | 'No Ads Monthly' | 'Pro Monthly' | 'Pro Yearly';

export interface ActivateIAPSubscriptionIn {
  platform: 'ios' | 'android';
  product_id: string;
  external_id: string;
  //receipt?: string | null;
}


export async function activateIAPSubscription(
  input: ActivateIAPSubscriptionIn,
): Promise<{ ok: boolean; plan: Plan; subscriptionEndAt?: string }> {
  return request<{ ok: boolean; plan: Plan; subscriptionEndAt?: string }>(
    ENDPOINTS.subscription,
    {
      method: 'POST',
      body: JSON.stringify(input),  // field names are already correct
    },
  );
}

export async function sendChat(
  messages: Array<Pick<ChatMessage, 'role' | 'content'>>,
  sessionId: string,
  strategy?: string,
  tutorialMode = false,
  requestId?: string,
): Promise<ChatBackendResponse> {
  const message = extractMessage(messages);

  const json = await request<ChatBackendResponse>(ENDPOINTS.chat, {
    method: 'POST',
    body: JSON.stringify({
      message,
      question: message,          // legacy, fine to keep
      strategy: strategy || null,
      session_id: sessionId,
      tutorial_mode: tutorialMode,
      request_id: requestId,
    }),
  });

  const players = (json.data?.players || []).map((player) => {
    const meta = player.meta as (PlayerData['meta'] & Record<string, unknown>) | undefined;
    if (!meta) return player;

    const positionCounts = normalizePositionCounts(meta.positionCounts ?? meta.position_counts);
    const positionNamesSeen = normalizePositionNames(meta.positionNamesSeen ?? meta.position_names_seen, positionCounts);
    const positionCountTotal =
      toFiniteNumber(meta.positionCountTotal ?? meta.position_count_total) ??
      Object.values(positionCounts).reduce((total, count) => total + count, 0);
    const primaryPositionCode = roleShortCode(meta.primaryPositionCode ?? meta.primary_position_code) ?? positionNamesSeen[0];

    return {
      ...player,
      meta: {
        ...meta,
        ...normalizePlayerContract(meta),
        teamId: toFiniteNumber(meta.teamId ?? meta.team_id),
        leagueId: toFiniteNumber(meta.leagueId ?? meta.league_id),
        imageUrl:
          (typeof meta.imageUrl === 'string' && meta.imageUrl.trim()) ||
          (typeof meta.image_url === 'string' && meta.image_url.trim()) ||
          undefined,
        teamLogoUrl:
          cleanImageUrl(meta.teamLogoUrl ?? meta.team_logo_url ?? meta.team_image_url ?? meta.team_image_path) ||
          sportmonksTeamImage(meta.teamId ?? meta.team_id),
        leagueLogoUrl:
          cleanImageUrl(meta.leagueLogoUrl ?? meta.league_logo_url ?? meta.league_image_url ?? meta.league_image_path) ||
          sportmonksLeagueImage(meta.leagueId ?? meta.league_id),
        contractTeamLogoUrl:
          cleanImageUrl(meta.contractTeamLogoUrl ?? meta.contract_team_logo_url ?? meta.contract_team_image_url) ||
          sportmonksTeamImage(meta.contractTeamId ?? meta.contract_team_id),
        league: normalizeLeagueName(meta.league as string | undefined),
        ...(Object.keys(positionCounts).length ? { positionCounts } : {}),
        ...(positionNamesSeen.length ? { positionNamesSeen } : {}),
        ...(positionCountTotal ? { positionCountTotal } : {}),
        ...(primaryPositionCode ? { primaryPositionCode } : {}),
      },
    };
  });

  // Normalize
  return {
    freeChatMessagesRemaining: json.freeChatMessagesRemaining,
    response: (json.response ?? '').toString(),
    data: { players },
    response_parts: json.response_parts ?? [],
  };
}

export async function sendReachOut(message: string): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>(ENDPOINTS.reachOut, {
    method: 'POST',
    body: JSON.stringify({ message }),
  });
}

/**
 * Optional reset endpoint
 * POST /reset?session_id=abc   (FastAPI parses query param)
 */

export async function resetSession(sessionId: string): Promise<boolean> {
  const res = await request<{ ok: boolean }>(
    `${ENDPOINTS.reset}?session_id=${encodeURIComponent(sessionId)}`,
    { method: 'POST' }
  );
  return !!res?.ok;
}

export const ROLE_SHORT_TO_LONG: Record<string, string> = {
  GK: 'Goalkeeper',
  LWB: 'Left Wing Back',
  LB: 'Left Back',
  LCB: 'Left Center Back',
  CB: 'Center Back',
  RCB: 'Right Center Back',
  RB: 'Right Back',
  RWB: 'Right Wing Back',
  LM: 'Left Midfield',
  LDM: 'Left Defensive Midfield',
  LCM: 'Left Center Midfield',
  LAM: 'Left Attacking Midfield',
  CM: 'Center Midfield',
  CAM: 'Center Attacking Midfield',
  CDM: 'Center Defensive Midfield',
  RDM: 'Right Defensive Midfield',
  RCM: 'Right Center Midfield',
  RAM: 'Right Attacking Midfield',
  RM: 'Right Midfield',
  CF: 'Center Forward',
  RCF: 'Right Center Forward',
  LCF: 'Left Center Forward',
  LW: 'Left Wing',
  RW: 'Right Wing',
};

export const ROLE_LONG_TO_SHORT: Record<string, string> = {
  // 1) canonical long -> short
  ...Object.fromEntries(
    Object.entries(ROLE_SHORT_TO_LONG).map(([short, long]) => [long, short]),
  ),
  // 2) extra allowed variants / aliases
  'Goal Keeper': 'GK',
  'Central Midfield': 'CM',
  'Centre Back': 'CB',
  'Attacking Midfield': 'CAM',
  'Defensive Midfield': 'CDM',
  'Centre Forward': 'CF',
  'Attacker': 'CF',
};

/** Row order shared by the three-column role pickers. */
export const PLAYER_ROLE_GRID_ORDER = ['LW', 'CF', 'RW', 'LM', 'CAM', 'RM', 'LB', 'CM', 'RB', 'CB', 'CDM', 'GK'] as const;

export const ROLE_PICKER_ORDER = [
  'GK',
  'LB',
  'RB',
  'CB',
  'LM',
  'RM',
  'CDM',
  'CM',
  'CAM',
  'LW',
  'RW',
  'CF',
] as const;

const ROLE_ALIASES: Record<string, string> = {
  G: 'GK',
  GK: 'GK',
  GOALKEEPER: 'GK',
  'GOAL KEEPER': 'GK',
  goalkeeper: 'GK',
  'goal keeper': 'GK',
  A: 'CF',
  ATTACKER: 'CF',
  attacker: 'CF',
  FORWARD: 'CF',
  forward: 'CF',
  F: 'CF',
  MIDFIELDER: 'CM',
  midfielder: 'CM',
  M: 'CM',
  DEFENDER: 'CB',
  defender: 'CB',
  D: 'CB',
};

const ROLE_COLLAPSE_TO_PICKER: Record<string, string> = {
  LWB: 'LB',
  RWB: 'RB',
  LCB: 'CB',
  RCB: 'CB',
  LDM: 'CDM',
  RDM: 'CDM',
  LCM: 'CM',
  RCM: 'CM',
  LAM: 'CAM',
  RAM: 'CAM',
  LCF: 'CF',
  RCF: 'CF',
};

export function rolePickerCode(value?: string | null) {
  const normalized = String(value || '').trim();
  if (!normalized) return '';
  const upper = normalized.toUpperCase();
  const direct = ROLE_PICKER_ORDER.includes(upper as any) ? upper : undefined;
  const longMatch =
    ROLE_LONG_TO_SHORT[normalized] ??
    Object.entries(ROLE_LONG_TO_SHORT).find(([long]) => long.toLowerCase() === normalized.toLowerCase())?.[1];
  const alias = direct || longMatch || ROLE_ALIASES[upper] || ROLE_ALIASES[normalized.toLowerCase()];
  if (!alias) return '';
  return ROLE_PICKER_ORDER.includes(alias as any) ? alias : ROLE_COLLAPSE_TO_PICKER[alias] || '';
}

const HIDDEN_LEAGUE_NAMES = new Set([
  'champions league',
  'uefa champions league',
  "uefa women's champions league",
  'europa league',
  'uefa europa league',
  'europa conference league',
  'uefa europa conference league',
  'conference league',
  'fa cup',
  'the fa cup',
  'emirates fa cup',
  'coupe de france',
  'copa del rey',
  'knvb beker',
  'Taça De Portugal',
  'Taca De Portugal',
  'coppa italia',
  'dfb pokal',
  'uefa youth league',
  'russian cup',
  'kings cup',
  'atlantic cup',
  'copa libertadores',
]);

function normalizeLeagueName(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const normalized = trimmed.toLowerCase().replace(/[\u2018\u2019]/g, "'");
  return HIDDEN_LEAGUE_NAMES.has(normalized) ? undefined : trimmed;
}


export type FavoritePlayer = PlayerContract & {
  performanceMetadata?: Record<string, unknown>;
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
  potential?: number;
  form?: number;
  gender?: string;
  height?: number;
  weight?: number;
  team?: string;
  league?: string;
  roles: string[];      // LONG strings from backend (e.g., "Center Back")
};

export type PlayerPoolSearchInput = {
  limit?: number;
  contractStatus?: 'loan' | 'permanent';
  loanEndDate?: string;
  contractEndDate?: string;
  name?: string;
  gender?: 'male' | 'female';
  nationality?: string;
  nationalityExact?: boolean;
  team?: string;
  teamExact?: boolean;
  league?: string;
  leagueExact?: boolean;
  minAge?: number;
  maxAge?: number;
  minHeight?: number;
  maxHeight?: number;
  position?: string;
  worldCupMode?: boolean;
};

export type PlayerPoolFilterOptions = {
  teamsByLeague?: Record<string, string[]>;
  teams: string[];
  leagues: string[];
  nationalities: string[];
  positions: string[];
};

export type PlayerPoolPotentialResponse = {
  player_id: string;
  status: 'ready';
  potential: number;
  source: 'db' | 'model';
};

export type PlayerPoolFormResponse = {
  player_id: string;
  status: 'ready';
  form: number;
  source: 'db' | 'model';
};

export type MatchupComparisonResponse = {
  player1: { id: string; player: PlayerData };
  player2: { id: string; player: PlayerData };
  player3?: { id: string; player: PlayerData };
  player4?: { id: string; player: PlayerData };
};

export type DailyScoutText = { en: string; tr: string };
export type DailyScoutAttempt = {
  status: 'available' | 'skipped' | 'completed';
  chosenPlayerId?: string | null;
  isCorrect?: boolean | null;
  score?: number | null;
  needsNickname: boolean;
};
export type DailyScoutChallenge = {
  challengeId: string;
  challengeDate: string;
  strategy: DailyScoutText;
  question: DailyScoutText;
  choices: Array<{ id: string; player: PlayerData }>;
  winnerPlayerId?: string | null;
  explanation?: DailyScoutText | null;
  attempt: DailyScoutAttempt;
};
type PlayerPoolRawRow = {
  id?: string | number;
  content?: unknown;
  [key: string]: unknown;
};

const PLAYER_POOL_METADATA_SKIP_KEYS = new Set([
  'is_on_loan', 'contract_team_id', 'contract_team_name', 'loan_end_date', 'contract_end_date', 'end_date',
  'isOnLoan', 'contractTeamId', 'contractTeamName', 'loanEndDate', 'contractEndDate', 'endDate',
  'id',
  'player_id',
  'team_id',
  'league_id',
  'teamId',
  'leagueId',
  'team_image_url',
  'team_image_path',
  'team_logo_url',
  'teamLogoUrl',
  'league_image_url',
  'league_image_path',
  'league_logo_url',
  'leagueLogoUrl',
  'contract_team_logo_url',
  'contract_team_image_url',
  'contractTeamLogoUrl',
  'name',
  'player_name',
  'player_name_norm',
  'player_key',
  'player_key_norm',
  'nationality',
  'nationality_name',
  'team',
  'team_name',
  'team_name_norm',
  'league',
  'league_name',
  'league_name_norm',
  'position_name',
  'position_counts',
  'position_count_total',
  'position_names_seen',
  'primary_position_code',
  'roles',
  'positions',
  'gender',
  'age',
  'height',
  'weight',
  'potential',
  'form',
  'match_count',
]);

function roleShortCode(role: unknown): string | null {
  if (typeof role !== 'string' && typeof role !== 'number') return null;
  const trimmed = String(role).trim();
  if (!trimmed) return null;
  return rolePickerCode(trimmed) || null;
}

function normalizeRole(role: unknown): string | null {
  if (typeof role !== 'string') return null;
  const trimmed = role.trim();
  if (!trimmed) return null;
  const short = roleShortCode(trimmed);
  return short && ROLE_SHORT_TO_LONG[short] ? ROLE_SHORT_TO_LONG[short] : ROLE_SHORT_TO_LONG[trimmed] ?? trimmed;
}

function normalizePositionCounts(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.entries(value as Record<string, unknown>)
    .map(([key, count]) => [roleShortCode(key), toFiniteNumber(count)] as const)
    .filter((entry): entry is [string, number] => Boolean(entry[0]) && typeof entry[1] === 'number' && entry[1] > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .reduce<Record<string, number>>((acc, [key, count]) => {
      acc[key] = (acc[key] || 0) + count;
      return acc;
    }, {});
}

function normalizePositionNames(value: unknown, counts: Record<string, number>): string[] {
  const names = Array.isArray(value) ? value.map(roleShortCode).filter(Boolean) as string[] : [];
  const unique = Array.from(new Set(names));
  if (unique.length) return unique;
  return Object.keys(counts);
}

function toFiniteNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const cleaned = value.trim().replace(/%$/, "").trim();
    if (!cleaned) return undefined;
    const num = Number(cleaned);
    if (Number.isFinite(num)) return num;
  }
  return undefined;
}

function physicalMeasurement(value: unknown): number | undefined {
  const parsed = toFiniteNumber(typeof value === 'string' ? value.trim().replace(/\s*(cm|kg)$/i, '') : value);
  return parsed !== undefined && parsed > 0 ? parsed : undefined;
}

export function normalizePlayerPoolContent(content: unknown, fallbackId: string): PlayerData | null {
  let source = content;

  if (typeof source === 'string') {
    try {
      source = JSON.parse(source);
    } catch {
      return null;
    }
  }

  if (!source || typeof source !== 'object') return null;

  const raw = source as Record<string, unknown>;
  const name =
    (typeof raw.name === 'string' && raw.name) ||
    (typeof raw.player_name === 'string' && raw.player_name) ||
    fallbackId;

  if (!name) return null;

  const positionCounts = normalizePositionCounts(raw.position_counts);
  const positionNamesSeen = normalizePositionNames(raw.position_names_seen, positionCounts);
  const positionCountTotal =
    toFiniteNumber(raw.position_count_total) ??
    Object.values(positionCounts).reduce((total, count) => total + count, 0);
  const primaryPositionCode = roleShortCode(raw.primary_position_code) ?? positionNamesSeen[0];
  const rawRoles = Array.isArray(raw.roles)
    ? raw.roles
    : Array.isArray(raw.positions)
      ? raw.positions
      : [raw.position_name].filter(Boolean);

  const orderedRoleCodes = positionNamesSeen.length
    ? positionNamesSeen
    : Array.from(new Set(rawRoles.map(roleShortCode).filter(Boolean) as string[]));
  const rolesFromDistribution = orderedRoleCodes
    .map((code) => ROLE_SHORT_TO_LONG[code] ?? code)
    .filter(Boolean);
  const roles = rolesFromDistribution.length
    ? rolesFromDistribution
    : (rawRoles.map(normalizeRole).filter(Boolean) as string[]);

  const stats = Object.entries(raw)
    .filter(([metric]) => !PLAYER_POOL_METADATA_SKIP_KEYS.has(metric))
    .map(([metric, value]) => {
      const numericValue = toFiniteNumber(value);
      return numericValue === undefined ? null : { metric, value: numericValue };
    })
    .filter(Boolean) as PlayerData['stats'];

  return {
    name,
    stats,
    meta: {
      ...normalizePlayerContract(raw),
      sportmonksId: toFiniteNumber(raw.player_id),
      teamId: toFiniteNumber(raw.teamId ?? raw.team_id),
      leagueId: toFiniteNumber(raw.leagueId ?? raw.league_id),
      imageUrl:
        (typeof raw.imageUrl === 'string' && raw.imageUrl.trim()) ||
        (typeof raw.image_url === 'string' && raw.image_url.trim()) ||
        undefined,
      teamLogoUrl:
        cleanImageUrl(raw.teamLogoUrl ?? raw.team_logo_url ?? raw.team_image_url ?? raw.team_image_path) ||
        sportmonksTeamImage(raw.teamId ?? raw.team_id),
      leagueLogoUrl:
        cleanImageUrl(raw.leagueLogoUrl ?? raw.league_logo_url ?? raw.league_image_url ?? raw.league_image_path) ||
        sportmonksLeagueImage(raw.leagueId ?? raw.league_id),
      contractTeamLogoUrl:
        cleanImageUrl(raw.contractTeamLogoUrl ?? raw.contract_team_logo_url ?? raw.contract_team_image_url) ||
        sportmonksTeamImage(raw.contractTeamId ?? raw.contract_team_id),
      matchCount: toFiniteNumber(raw.match_count),
      nationality:
        (typeof raw.nationality === 'string' && raw.nationality) ||
        (typeof raw.nationality_name === 'string' && raw.nationality_name) ||
        undefined,
      age: toFiniteNumber(raw.age),
      roles,
      positionCounts,
      positionCountTotal,
      positionNamesSeen,
      primaryPositionCode,
      potential: toFiniteNumber(raw.potential) ?? toFiniteNumber(raw.potential_score),
      form: toFiniteNumber(raw.form) ?? toFiniteNumber(raw.form_score),
      gender: typeof raw.gender === 'string' ? raw.gender : undefined,
      height: physicalMeasurement(raw.height),
      weight: physicalMeasurement(raw.weight),
      team:
        (typeof raw.team === 'string' && raw.team) ||
        (typeof raw.team_name === 'string' && raw.team_name) ||
        undefined,
      league: normalizeLeagueName(raw.league) ?? normalizeLeagueName(raw.league_name),
    },
  };
}

export async function searchPlayerPool(
  input: PlayerPoolSearchInput,
): Promise<Array<{ id: string; player: PlayerData }>> {
  const rows = await request<PlayerPoolRawRow[]>(ENDPOINTS.playerPoolSearch, {
    method: 'POST',
    body: JSON.stringify(input),
  });

  return (rows || [])
    .map((row, index) => {
      const id = String(row.id ?? `player-pool-${index}`);
      const player = normalizePlayerPoolContent(row.content ?? row, id);
      return player ? { id, player } : null;
    })
    .filter(Boolean) as Array<{ id: string; player: PlayerData }>;
}

export async function getWeeklyPopularPlayers(
  limit = 10,
  worldCupMode = false,
): Promise<Array<{ id: string; player: PlayerData }>> {
  const rows = await request<PlayerPoolRawRow[]>(ENDPOINTS.playerPoolWeeklyPopular, {
    method: 'POST',
    body: JSON.stringify({ limit, worldCupMode }),
  });

  return (rows || [])
    .map((row, index) => {
      const id = String(row.id ?? `weekly-popular-${index}`);
      const player = normalizePlayerPoolContent(row.content ?? row, id);
      if (player?.meta) {
        delete player.meta.potential;
        delete player.meta.form;
      }
      return player ? { id, player } : null;
    })
    .filter(Boolean) as Array<{ id: string; player: PlayerData }>;
}

function withWorldCupQuery(path: string, worldCupMode = false) {
  return worldCupMode ? `${path}?worldCupMode=true` : path;
}

export async function recordPlayerPoolSearchHit(playerId: string, worldCupMode = false): Promise<void> {
  await request<{ ok: boolean }>(withWorldCupQuery(ENDPOINTS.playerPoolSearchHit(playerId), worldCupMode), {
    method: 'POST',
  });
}

export async function getPlayerPoolOptions(worldCupMode = false): Promise<PlayerPoolFilterOptions> {
  const options = await request<PlayerPoolFilterOptions>(withWorldCupQuery(ENDPOINTS.playerPoolOptions, worldCupMode));
  return {
    ...options,
    leagues: (options.leagues || []).filter((league) => !!normalizeLeagueName(league)),
  };
}

export async function revealPlayerPoolPotential(
  playerId: string,
  worldCupMode = false,
): Promise<PlayerPoolPotentialResponse> {
  return request<PlayerPoolPotentialResponse>(withWorldCupQuery(ENDPOINTS.playerPoolPotential(playerId), worldCupMode), {
    method: 'POST',
  });
}

export async function revealPlayerPoolForm(
  playerId: string,
  worldCupMode = false,
): Promise<PlayerPoolFormResponse> {
  return request<PlayerPoolFormResponse>(withWorldCupQuery(ENDPOINTS.playerPoolForm(playerId), worldCupMode), {
    method: 'POST',
  });
}

export async function getMatchupComparison(
  player1Id: string,
  player2Id: string,
  worldCupMode = false,
  player3Id?: string,
  player4Id?: string,
  sportmonksIds: Array<number | undefined> = [],
): Promise<MatchupComparisonResponse> {
  // The mobile endpoint returns pairs. Fetch the additional pair through the same
  // authenticated endpoint so every selected player receives complete comparison data.
  if (player3Id) {
    const [first, extra] = await Promise.all([
      getMatchupComparison(player1Id, player2Id, worldCupMode, undefined, undefined, sportmonksIds.slice(0, 2)),
      getMatchupComparison(player3Id, player4Id ?? player1Id, worldCupMode, undefined, undefined, [sportmonksIds[2], player4Id ? sportmonksIds[3] : sportmonksIds[0]]),
    ]);
    return { ...first, player3: extra.player1, ...(player4Id ? { player4: extra.player2 } : {}) };
  }

  const row = await request<{
    player1: PlayerPoolRawRow;
    player2: PlayerPoolRawRow;
    player3?: PlayerPoolRawRow;
  }>(ENDPOINTS.playerPoolMatchupComparison, {
    method: 'POST',
    body: JSON.stringify({ player1Id, player2Id, worldCupMode, player1SportmonksId: sportmonksIds[0], player2SportmonksId: sportmonksIds[1] }),
  });

  const player1IdOut = String(row.player1.id ?? player1Id);
  const player2IdOut = String(row.player2.id ?? player2Id);
  const player3IdOut = row.player3 ? String(row.player3.id ?? player3Id ?? '') : undefined;
  const player1 = normalizePlayerPoolContent(row.player1.content ?? row.player1, player1IdOut);
  const player2 = normalizePlayerPoolContent(row.player2.content ?? row.player2, player2IdOut);
  const player3 = row.player3 && player3IdOut
    ? normalizePlayerPoolContent(row.player3.content ?? row.player3, player3IdOut)
    : undefined;

  if (!player1 || !player2) {
    throw new Error('Could not load matchup comparison.');
  }

  return {
    player1: { id: player1IdOut, player: player1 },
    player2: { id: player2IdOut, player: player2 },
    ...(player3 && player3IdOut ? { player3: { id: player3IdOut, player: player3 } } : {}),
  };
}

function normalizeDailyScoutChallenge(raw: any): DailyScoutChallenge {
  return {
    challengeId: String(raw.challengeId ?? raw.challenge_id ?? ''),
    challengeDate: String(raw.challengeDate ?? raw.challenge_date ?? ''),
    strategy: raw.strategy ?? { en: '', tr: '' },
    question: raw.question ?? { en: '', tr: '' },
    winnerPlayerId:
      raw.winnerPlayerId === undefined || raw.winnerPlayerId === null
        ? null
        : String(raw.winnerPlayerId),
    explanation: raw.explanation ?? null,
    attempt: {
      status: raw.attempt?.status ?? 'available',
      chosenPlayerId:
        raw.attempt?.chosenPlayerId === undefined || raw.attempt?.chosenPlayerId === null
          ? null
          : String(raw.attempt.chosenPlayerId),
      isCorrect: raw.attempt?.isCorrect ?? null,
      score: typeof raw.attempt?.score === 'number' ? raw.attempt.score : null,
      needsNickname: !!raw.attempt?.needsNickname,
    },
    choices: (raw.choices || [])
      .map((choice: any, index: number) => {
        const id = String(choice.id ?? `daily-scout-${index}`);
        const player = normalizePlayerPoolContent(choice.content ?? choice.player ?? choice, id);
        return player ? { id, player } : null;
      })
      .filter(Boolean),
  };
}

export async function getDailyScoutChallenge(): Promise<DailyScoutChallenge> {
  return normalizeDailyScoutChallenge(await request<any>(ENDPOINTS.dailyScoutChallenge));
}

export async function skipDailyScoutChallenge(): Promise<DailyScoutChallenge> {
  return normalizeDailyScoutChallenge(
    await request<any>(ENDPOINTS.dailyScoutChallengeSkip, { method: 'POST' }),
  );
}

export async function submitDailyScoutAnswer(
  challengeId: string,
  chosenPlayerId: string,
): Promise<DailyScoutChallenge> {
  return normalizeDailyScoutChallenge(
    await request<any>(ENDPOINTS.dailyScoutChallengeAnswer, {
      method: 'POST',
      body: JSON.stringify({ challengeId, chosenPlayerId, requireNickname: true }),
    }),
  );
}

export async function setDailyScoutNickname(nickname: string): Promise<{ nickname: string }> {
  return request<{ nickname: string }>(ENDPOINTS.dailyScoutChallengeNickname, {
    method: 'POST',
    body: JSON.stringify({ nickname }),
  });
}



export async function getFavoritePlayers(): Promise<FavoritePlayer[]> {
  const favorites = await request<FavoritePlayer[]>('/me/favorites');
  return (favorites || []).map((favorite) => {
    const performance = normalizePlayerPoolContent(favorite.performanceMetadata, favorite.playerId || favorite.id);
    return {
      ...favorite,
      ...normalizePlayerContract(favorite),
      league: normalizeLeagueName(favorite.league),
      reportStats: performance?.stats || [],
      matchCount: performance?.meta?.matchCount,
      positionCounts: performance?.meta?.positionCounts,
      positionCountTotal: performance?.meta?.positionCountTotal,
      positionNamesSeen: performance?.meta?.positionNamesSeen,
    };
  });
}

type AddFavoriteIn = {
  sportmonksId?: number;
  playerId?: string;
  name: string;
  nationality?: string;
  age?: number;
  potential?: number;
  form?: number;
  gender?: string;
  height?: number;
  weight?: number;
  team?: string;
  league?: string;
  worldCupMode?: boolean;
  formRevealed?: boolean;
  // can be SHORT or LONG – we’ll normalize to LONG before sending
  roles: string[];
};

export async function addFavoritePlayer(input: AddFavoriteIn): Promise<FavoritePlayer> {
  const longRoles = (input.roles || []).map(r => ROLE_SHORT_TO_LONG[r] ?? r);
  return request<FavoritePlayer>('/me/favorites', {
    method: 'POST',
    body: JSON.stringify({ ...input, league: normalizeLeagueName(input.league), roles: longRoles }),
  });
}

export async function deleteFavoritePlayer(id: string): Promise<void> {
  return request<void>(`/me/favorites/${id}`, { method: 'DELETE' });
}

export type UILang = 'en' | 'tr';

export type Profile = {
  id: number;
  email: string;
  dob?: string | null;
  country?: string | null;
  plan: string;
  favorite_players: any[];
  uiLanguage?: UILang;
  subscriptionEndAt?: string | null;
  consent?: boolean;
  tutorialCompleted?: boolean;
  freeChatMessagesRemaining?: number;
};

// --- Teach request() to forward language on every call ---
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await AsyncStorage.getItem('auth_token');
  const lang = (await AsyncStorage.getItem('app.lang')) as UILang | null; // 'en' | 'tr' | null

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (lang)  headers['Accept-Language'] = lang;      // <--- forward user’s language to backend

  const res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  const text = await res.text();

  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const data = text ? JSON.parse(text) : null;
      if (data?.detail) msg = data.detail;
    } catch {
      if (text) msg = text;
    }
    throw new Error(msg);
  }
  return (text ? JSON.parse(text) : {}) as T;
}

export async function health(): Promise<boolean> {
  try {
    await request('/health');
    return true;
  } catch {
    return false;
  }
}


// -------- Auth
export async function signUp(input: {
  referralCode?: string;
  email: string;
  password: string;
  dob: string;      // YYYY-MM-DD
  country: string;
  favorite_players?: FavoritePlayer[];
  plan?: string;
  newsletter?: boolean;
}): Promise<{ ok: boolean }> {
  return request('/auth/signup', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function login(input: {
  email: string;
  password: string;
  uiLanguage?: UILang;
}): Promise<{ token: string; user: Profile }> {
  const data = await request<{ token: string; user: Profile }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  await AsyncStorage.setItem('auth_token', data.token);
  return data;
}

export async function logout(): Promise<void> {
  try {
    await request('/logout', { method: 'POST' });
  } finally {
    await AsyncStorage.removeItem('auth_token');
  }
}


// -------- Profile
export async function getMe(): Promise<Profile> {
  return request<Profile>('/me');
}

export async function updateMe(patch: Partial<Pick<Profile, 'dob' | 'country' | 'plan' | 'favorite_players' | 'uiLanguage' | 'consent'>>): Promise<Profile> {
  return request<Profile>('/me', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export async function updateConsent(consent: boolean): Promise<Profile> {
  return request<Profile>('/me/consent', {
    method: 'PATCH',
    body: JSON.stringify({ consent }),
  });
}

export async function updateTutorialCompletion(tutorialCompleted = true): Promise<Profile> {
  return request<Profile>('/me/tutorial', {
    method: 'PATCH',
    body: JSON.stringify({ tutorialCompleted }),
  });
}

// ----- Email code (Reset)
export async function requestPasswordReset(email: string): Promise<{ ok: boolean }> {
  return request('/auth/request_reset', { method: 'POST', body: JSON.stringify({ email }) });
}
export async function verifyResetCode(email: string, code: string): Promise<{ ok: boolean; resetToken: string }> {
  return request('/auth/verify_reset', { method: 'POST', body: JSON.stringify({ email, code }) });
}

// ----- Email code (Signup)
export async function requestSignupCode(email: string): Promise<{ ok: boolean }> {
  return request('/auth/request_signup_code', { method: 'POST', body: JSON.stringify({ email }) });
}
export async function verifySignupCode(email: string, code: string, uiLanguage: UILang, referralCode?: string): Promise<{ ok: boolean }> {
  return request('/auth/verify_signup_code', { method: 'POST', body: JSON.stringify({ email, code, uiLanguage, referralCode }) });
}

export type ReferralOffer = {
  sandbox?: boolean;
  productId: string;
  redemptionCode?: string;
  basePlanId?: string;
  offerId?: string;
  price?: {amount: number; currency: string} | null;
  period?: string;
  cycles?: number;
};
export type ReferralState = {
  code: string | null;
  offers: Partial<Record<'plus_monthly' | 'pro_monthly' | 'pro_yearly', ReferralOffer>>;
};
export function validateReferralCode(code: string) {
  return request<{code: string}>('/auth/referral/validate', {method: 'POST', body: JSON.stringify({code})});
}
export function setReferralCode(code: string) {
  return request<{code: string}>('/me/referral', {method: 'POST', body: JSON.stringify({code})});
}
export function getReferralOffers(platform: 'ios' | 'android', storefront = '', storeEnvironment: 'production' | 'sandbox' = 'production') {
  return request<ReferralState>(`/me/referral?platform=${platform}&storefront=${encodeURIComponent(storefront)}&store_environment=${storeEnvironment}`);
}

export async function setNewPassword(input: { email: string; new_password: string; resetToken?: string }): Promise<{ ok: boolean }> {
  return request('/auth/set_new_password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
// -------- Account
/** Permanently delete the authenticated user. Returns void (204 expected). */
export async function deleteAccount(): Promise<void> {
  // Uses the same auth header setup inside request()
  await request<void>(ENDPOINTS.me, { method: 'DELETE' });
}

// ---------- Scouting Report
export type ScoutingReportStatus = 'ready' | 'processing' | 'error' | 'failed';

export type ScoutingReportResponse = {
  favorite_player_id: string;
  rewarded_sections_enabled?: boolean;
  status: ScoutingReportStatus;
  content?: string | null;
  content_json?: any;
  language?: string;
  version?: number;
};

export type PlayerIdentityPayload = {
  sportmonksId?: number;
  playerId?: string;
  clubPlayerId?: number;
  worldCupMode?: boolean;
  name?: string;
  gender?: string;
  nationality?: string;
  team?: string;
  league?: string;
  age?: number;
  height?: number;
  weight?: number;
  potential?: number;
  form?: number;
  tutorial_mode?: boolean;
};

export async function getScoutingReport(
  favoriteId: string,
  player?: PlayerIdentityPayload,
  lazy = false,
): Promise<ScoutingReportResponse> {
  return request<ScoutingReportResponse>(`/me/favorites/${favoriteId}/report${lazy ? '?lazy=true' : ''}`, {
    method: 'POST',
    body: JSON.stringify(player ?? {}),
  });
}

export type ScoutingNarrativeSection = 'strengths' | 'weaknesses' | 'role_usage';

export async function getFavoriteScoutingReportSection(favoriteId:string,section:ScoutingNarrativeSection,player?:PlayerIdentityPayload,rewarded=false):Promise<ScoutingReportResponse>{
  return request<ScoutingReportResponse>(`/me/favorites/${favoriteId}/report-progress/sections/${section}${rewarded ? '?rewarded=true' : ''}`,{method:'POST',body:JSON.stringify(player??{})});
}

export async function getPlayerPoolScoutingReport(
  player: PlayerIdentityPayload
): Promise<ScoutingReportResponse> {
  return request<ScoutingReportResponse>('/player-pool/report', {
    method: 'POST',
    body: JSON.stringify(player ?? {}),
  });
}

/** Durable report flow used by current clients. Legacy clients keep the synchronous endpoint above. */
export async function getPlayerPoolScoutingReportProgress(
  player: PlayerIdentityPayload
): Promise<ScoutingReportResponse> {
  return request<ScoutingReportResponse>('/player-pool/report-progress', {
    method: 'POST',
    body: JSON.stringify(player ?? {}),
  });
}

export async function getPlayerPoolScoutingReportSection(player:PlayerIdentityPayload,section:ScoutingNarrativeSection,rewarded=false):Promise<ScoutingReportResponse>{
  return request<ScoutingReportResponse>(`/player-pool/report-progress/sections/${section}${rewarded ? '?rewarded=true' : ''}`,{method:'POST',body:JSON.stringify(player??{})});
}

/** League data uses the same authenticated transport as existing mobile endpoints. */
export function leaguePoolRequest<T>(action: 'options' | 'search', body: object): Promise<T> {
  return request<T>(`/league-pool/${action}`, { method: 'POST', body: JSON.stringify(body) });
}

export type MatchupSource = { key: string; country: string; leagueShortCode: string; team: string; competition: string; matchCount: number };
export function getMatchupSources(playerId: string, sportmonksId?: number): Promise<MatchupSource[]> {
  return request(`/matchup/players/${encodeURIComponent(playerId)}/sources${sportmonksId === undefined ? '' : `?sportmonksId=${sportmonksId}`}`);
}
export async function getMatchupSourcePlayer(playerId: string, sources: string[], sportmonksId?: number) {
  const [row, available] = await Promise.all([
    request<PlayerPoolRawRow>(`/matchup/players/${encodeURIComponent(playerId)}/data`, { method: 'POST', body: JSON.stringify({ sources, sportmonksId }) }),
    sources.length ? getMatchupSources(playerId, sportmonksId) : Promise.resolve([] as MatchupSource[]),
  ]);
  const player = normalizePlayerPoolContent(row.content, playerId);
  if (!player) throw new Error('Comparison data is unavailable.');
  const selectedSources = available.filter(source => sources.includes(source.key));
  let selectedTeamId: number | undefined;
  let selectedLeagueId: number | undefined;
  if (selectedSources.length === 1) {
    try {
      const ids = JSON.parse(selectedSources[0].key);
      if (Array.isArray(ids)) {
        selectedTeamId = toFiniteNumber(ids[0]);
        selectedLeagueId = toFiniteNumber(ids[1]);
      }
    } catch {
      // Older backends may return opaque source keys; the icon fallback remains available.
    }
  }
  player.meta = {
    ...player.meta,
    sportmonksId: sportmonksId ?? player.meta?.sportmonksId,
    ...(selectedTeamId ? { teamId: selectedTeamId, teamLogoUrl: sportmonksTeamImage(selectedTeamId) } : {}),
    ...(selectedLeagueId ? { leagueId: selectedLeagueId, leagueLogoUrl: sportmonksLeagueImage(selectedLeagueId) } : {}),
    comparisonSources: selectedSources.map(({competition,leagueShortCode,team}) => ({competition,leagueShortCode,team})),
  };
  return { id: playerId, player };
}

/** Historical season endpoints use the existing authenticated mobile transport. */
export function seasonDataRequest<T>(path: string, body?: object): Promise<T> {
  return request<T>(`/player-comp-season/${path}`, body === undefined ? undefined : { method: 'POST', body: JSON.stringify(body) });
}

export function teamPoolRequest<T>(action: 'options' | 'search', body: object): Promise<T> {
  return request<T>(`/team-pool/${action}`, {method: 'POST', body: JSON.stringify(body)});
}

export function matchPoolRequest<T>(path: string, body?: object): Promise<T> {
  return request<T>(path, body === undefined ? undefined : {method: 'POST', body: JSON.stringify(body)});
}

export function deleteSavedMatch(fixtureId: number): Promise<{ok:boolean}> {
  return request(`/favorite-matches/fixtures/${fixtureId}`, {method:'DELETE'});
}

/** Organization center uses the existing mobile authentication and refresh transport. */
export function leaguePerformanceRequest<T>(path: '/league-performance/options' | '/league-performance/search' | '/league-standings' | '/league-insights', body: object): Promise<T> {
  return request<T>(path, {method: 'POST', body: JSON.stringify(body)});
}
export async function getLeaguePerformancePlayer(playerId: number): Promise<{id: string; player: PlayerData}> {
  const row = await request<PlayerPoolRawRow>(`/league-insights/players/${playerId}`);
  const player = normalizePlayerPoolContent(row.content, String(playerId));
  if (!player) throw new Error('Player card unavailable');
  return {id: String(row.id), player};
}

export function teamPortfolioRequest<T>(path: string, method: 'GET' | 'POST' | 'DELETE' = 'GET', body?: object): Promise<T> {
  return request<T>(path, {method, ...(body === undefined ? {} : {body: JSON.stringify(body)})});
}

// Pro workspace uses the same authenticated transport and pool normalizer.
export async function proWorkspaceRequest<T>(action: string, payload: unknown): Promise<T> {
  return request<T>(`/pro/${action}`, {method: 'POST', body: JSON.stringify(payload)});
}
export function getProPlayerPercentiles(playerId: string, signal?: AbortSignal) {
  return request<import('@/utils/reportPercentiles').DomesticPercentiles>(`/pro/players/${encodeURIComponent(playerId)}/percentiles`, {signal});
}
export function normalizeProPlayer(row: {id: string | number; content: Record<string, unknown>}): {id: string; player: PlayerData} {
  const id = String(row.id);
  const player = normalizePlayerPoolContent(row.content, id);
  if (!player) throw new Error('Player profile unavailable');
  return {id, player};
}
