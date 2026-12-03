import {useWorkspaceActionAd} from '@/ads/useWorkspaceActionAd';
import PlayerCard from '@/components/PlayerCard';
import SpiderChart from '@/components/SpiderChart';
import { addFavoritePlayer,rolePickerCode } from '@/services/api';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { Map as MapIcon } from 'lucide-react-native';
import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Alert,StyleSheet,Text,View } from 'react-native';
import Svg,{ Circle,Defs,G,Line,LinearGradient,Path,Polygon,Rect,Stop,Text as SvgText } from 'react-native-svg';


import {
CONTRIBUTION_IMPACT_METRICS,
DEFENDING_METRICS,
ERRORS_DISCIPLINE_METRICS,
GK_METRICS,
PASSING_METRICS,
SHOOTING_METRICS,
toSpiderPoints,
} from '@/components/spiderRanges';

import ErrorsDisciplineTiles from '@/components/ErrorsDisciplineTiles';
import type { PlayerData } from '@/types';

type VisualKind = 'playerCard' | 'pitchMap' | 'metrics' | 'full';
type Props = { players: PlayerData[]; visualKind?: VisualKind };

type PitchRoleZoneCode = 'GK' | 'LB' | 'RB' | 'CB' | 'LM' | 'RM' | 'CDM' | 'CM' | 'CAM' | 'LW' | 'RW' | 'CF';
type PitchZone = { code: PitchRoleZoneCode; x: number; y: number; w: number; h: number };

const PITCH_ROLE_ZONES: PitchZone[] = [
  { code: 'GK', x: 2, y: 82, w: 52, h: 16 },
  { code: 'LB', x: 2, y: 60.667, w: 13, h: 21.333 },
  { code: 'LM', x: 2, y: 39.333, w: 13, h: 21.334 },
  { code: 'LW', x: 2, y: 18, w: 13, h: 21.333 },
  { code: 'CB', x: 15, y: 66, w: 26, h: 16 },
  { code: 'CDM', x: 15, y: 50, w: 26, h: 16 },
  { code: 'CM', x: 15, y: 34, w: 26, h: 16 },
  { code: 'CAM', x: 15, y: 18, w: 26, h: 16 },
  { code: 'RB', x: 41, y: 60.667, w: 13, h: 21.333 },
  { code: 'RM', x: 41, y: 39.333, w: 13, h: 21.334 },
  { code: 'RW', x: 41, y: 18, w: 13, h: 21.333 },
  { code: 'CF', x: 2, y: 2, w: 52, h: 16 },
];

function normalizePositionCounts(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.entries(value as Record<string, unknown>).reduce<Record<string, number>>((acc, [rawRole, rawCount]) => {
    const role = rolePickerCode(rawRole);
    const count = Number(rawCount);
    if (role && Number.isFinite(count) && count > 0) acc[role] = (acc[role] || 0) + count;
    return acc;
  }, {});
}

function normalizePositionNames(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.map((item) => rolePickerCode(String(item))).filter(Boolean)));
}

function toPitchZone(value: string): PitchRoleZoneCode | '' {
  const code = rolePickerCode(value);
  if (['GK', 'LB', 'RB', 'CB', 'LM', 'RM', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'CF'].includes(code)) {
    return code as PitchRoleZoneCode;
  }
  return '';
}

function normalizePitchZoneCounts(counts: Record<string, number>) {
  return Object.entries(counts).reduce<Partial<Record<PitchRoleZoneCode, number>>>((acc, [role, count]) => {
    const zone = toPitchZone(role);
    if (zone) acc[zone] = (acc[zone] || 0) + count;
    return acc;
  }, {});
}

function buildPitchZoneColorValues(zoneCounts: Partial<Record<PitchRoleZoneCode, number>>) {
  const leftWide = (zoneCounts.LM || 0) + (zoneCounts.LW || 0);
  const rightWide = (zoneCounts.RM || 0) + (zoneCounts.RW || 0);
  return PITCH_ROLE_ZONES.reduce<Partial<Record<PitchRoleZoneCode, number>>>((acc, zone) => {
    if (zone.code === 'LM' || zone.code === 'LW') acc[zone.code] = leftWide;
    else if (zone.code === 'RM' || zone.code === 'RW') acc[zone.code] = rightWide;
    else acc[zone.code] = zoneCounts[zone.code] || 0;
    return acc;
  }, {});
}

function getPlayerPositionSource(player: PlayerData) {
  const meta = (player.meta || {}) as PlayerData['meta'] & Record<string, unknown>;
  const counts = normalizePositionCounts(meta.positionCounts ?? meta.position_counts);
  const namesSeen = normalizePositionNames(meta.positionNamesSeen ?? meta.position_names_seen);
  const total =
    Object.values(counts).reduce((sum, count) => sum + count, 0) ||
    Number(meta.positionCountTotal || meta.position_count_total || 0);
  return { counts, namesSeen, total };
}

function hasPitchMapData(player: PlayerData) {
  const { counts, namesSeen } = getPlayerPositionSource(player);
  return Object.keys(counts).length > 0 || namesSeen.length > 0;
}

function WorkspacePitchMap({ zoneCounts, activeZones, total, roles, vertical }: {
  zoneCounts: Partial<Record<PitchRoleZoneCode, number>>;
  activeZones: Set<string>;
  total: number;
  roles: { role: string; pct: number | null }[];
  vertical: boolean;
}) {
  const { styles, CARD, JADE, LINE, MUTED, TEXT } = useThemedStyles(getModuleTheme);
  const { t } = useTranslation();
  const shadeCounts = vertical ? buildPitchZoneColorValues(zoneCounts) : zoneCounts;
  const max = Math.max(0, ...Object.values(shadeCounts));
  const zones = PITCH_ROLE_ZONES.map(zone => ({
    code: zone.code,
    x: vertical ? zone.x : 100 - zone.y - zone.h,
    y: vertical ? zone.y : zone.x,
    width: vertical ? zone.w : zone.h,
    height: vertical ? zone.h : zone.w,
  }));
  const [pitchWidth, setPitchWidth] = React.useState(0);
  const summary = roles.map(({ role, pct }) => pct === null ? role : `${role} ${pct || '<1'}%`).join(', ');

  return (
    <View style={[styles.workspaceMap, vertical && styles.verticalWorkspaceMap]}
      testID={vertical ? 'player-report-vertical-pitch' : 'workspace-pitch-map'}
      onLayout={vertical ? ({ nativeEvent: { layout } }) => setPitchWidth(Math.min(layout.width, layout.height * 0.56, 360)) : undefined}>
      <View style={[styles.workspacePitch, vertical && { width: pitchWidth, aspectRatio: 56 / 100 }]}>
        <Svg viewBox={vertical ? '0 0 56 100' : '0 0 100 56'} width="100%" height="100%" accessible accessibilityRole="image"
          accessibilityLabel={[t('pitchMap', 'Pitch Map'), summary].filter(Boolean).join('. ')}>
          {zones.map(({ code, ...area }) => {
            const shade = shadeCounts[code] ?? 0;
            const active = shade > 0 || activeZones.has(code);
            let adjacentRoleShade = 0;
            if (vertical && !active) {
              if (code === 'CAM' || code === 'CDM') adjacentRoleShade = zoneCounts.CM ?? 0;
              if (code === 'CM') adjacentRoleShade = Math.max(zoneCounts.CAM ?? 0, zoneCounts.CDM ?? 0);
              if (code === 'LM') adjacentRoleShade = zoneCounts.LB ?? 0;
              if (code === 'RM') adjacentRoleShade = zoneCounts.RB ?? 0;
            }
            const shaded = active || adjacentRoleShade > 0;
            const fillOpacity = shaded
              ? (0.12 + (max > 0 ? (active ? shade : adjacentRoleShade) / max : 0) * 0.18) * (active ? 1 : 0.5)
              : 0;
            if (!vertical && !shaded) return null;
            return <Rect key={code} {...area} testID={shaded ? `workspace-pitch-active-${code}` : undefined}
              fill={shaded ? JADE : 'none'} fillOpacity={fillOpacity}
              stroke={active ? JADE : MUTED} strokeOpacity={active ? 0.68 : 0.22} strokeWidth={0.26} />;
          })}
          <G transform={vertical ? 'matrix(0 -1 1 0 0 100)' : undefined} fill="none" stroke={MUTED} strokeOpacity={0.55} strokeWidth={0.34}>
            <Rect x={2} y={2} width={96} height={52} />
            <Path d="M50 2v52 M2 16h13v24H2 M98 16H85v24h13 M2 22h5v12H2 M98 22h-5v12h5" />
            {vertical && <Path testID="player-report-pitch-penalty-arcs"
              d="M15 22a7.5 7.5 0 0 1 0 12 M85 22a7.5 7.5 0 0 0 0 12" />}
            <Circle cx={50} cy={28} r={7} />
            <Circle cx={50} cy={28} r={0.45} fill={MUTED} />
          </G>
          {zones.map(({ code, x, y, width, height }) => {
            const centerX = x + width / 2;
            const centerY = y + height / 2;
            const count = zoneCounts[code] ?? 0;
            const active = activeZones.has(code);
            const share = count > 0 && total > 0 ? `${Math.round(count / total * 100) || '<1'}%` : '';
            const markerHeight = share ? 8 : 5.6;

            return (
              <G key={code}>
                <Rect x={centerX - 5.3} y={centerY - markerHeight / 2} width={10.6} height={markerHeight}
                  rx={0.3} fill={CARD} stroke={active ? JADE : LINE} strokeWidth={0.22} />
                <SvgText x={centerX} y={centerY - (share ? 1.6 : 0)} textAnchor="middle" alignmentBaseline="middle"
                  fill={active ? TEXT : MUTED} fontSize={2.9} fontWeight={active ? '700' : '500'}>{code}</SvgText>
                {!!share && <SvgText x={centerX} y={centerY + 1.9} textAnchor="middle" alignmentBaseline="middle"
                  fill={JADE} fontSize={2.55} fontWeight="700">{share}</SvgText>}
              </G>
            );
          })}
        </Svg>
      </View>
      {!vertical && roles.length > 0 && (
        <View style={styles.workspaceRoleList} testID="workspace-pitch-role-summary">
          {roles.map(({ role, pct }) => (
            <View key={role} style={styles.workspaceRolePill}>
              <Text style={styles.workspaceRoleCode}>{role}</Text>
              {pct !== null && <Text style={styles.workspaceRolePct}>{pct || '<1'}%</Text>}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function ChatPitchMap({ player, pro = false, workspace = false, vertical = false }: { player: PlayerData; pro?: boolean; workspace?: boolean; vertical?: boolean }) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, ACCENT, themeColor, PITCH_COLORS} = themed;

  const { t } = useTranslation();
  const { counts, namesSeen, total } = getPlayerPositionSource(player);
  const zoneCounts = normalizePitchZoneCounts(counts);
  const activeZones = new Set<string>([
    ...Object.keys(zoneCounts),
    ...(Object.keys(zoneCounts).length ? [] : namesSeen.map(toPitchZone).filter(Boolean)),
  ]);

  if (!activeZones.size) return null;

  const colorValues = buildPitchZoneColorValues(zoneCounts);
  const max = Math.max(...Object.values(colorValues), ...Object.values(zoneCounts), 0);
  const roleEntries = Object.entries(counts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([role, count]) => ({
      role,
      pct: total ? Math.round((count / total) * 100) : null,
    }));

  if (workspace) {
    const roles = roleEntries.length ? roleEntries : [...activeZones].map(role => ({ role, pct: null }));
    return <WorkspacePitchMap zoneCounts={zoneCounts} activeZones={activeZones} total={total} roles={roles} vertical={vertical} />;
  }

  return (
    <View style={[styles.pitchBubble, pro && {padding:0, backgroundColor:'transparent'}]}>
      <View style={styles.pitchHeader}>
        <View style={[styles.categoryTitleFrame, pro && {backgroundColor:'transparent',paddingHorizontal:0,paddingVertical:0}]}>
          <MapIcon size={18} color={pro ? ACCENT : themeColor("white", 'text')} strokeWidth={2.4} />
          <Text style={[styles.pitchTitle, pro && {color:ACCENT,fontSize:16,fontWeight:'800'}]}>{t('pitchMap', 'Pitch Map')}</Text>
        </View>
      </View>
      <View style={styles.pitchMapStage}>
        <View style={styles.pitchRoleList}>
          {roleEntries.map((entry) => (
            <View key={entry.role} style={styles.pitchRolePill}>
              <Text style={styles.pitchRoleCode}>{entry.role}</Text>
              {entry.pct !== null ? <Text style={styles.pitchRolePct}>{entry.pct}%</Text> : null}
            </View>
          ))}
        </View>
        <View style={styles.pitchMapWrap}>
          <Svg viewBox="0 0 56 100" width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="chatPitchShade" x1="0" x2="0" y1="0" y2="1">
                <Stop offset="0%" stopColor={PITCH_COLORS.edge} />
                <Stop offset="50%" stopColor={PITCH_COLORS.center} />
                <Stop offset="100%" stopColor={PITCH_COLORS.edge} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="56" height="100" fill="url(#chatPitchShade)" />
            {PITCH_ROLE_ZONES.map((zone) => {
              const count = zoneCounts[zone.code] || 0;
              const colorValue = colorValues[zone.code] || 0;
              const active = activeZones.has(zone.code) || Boolean(colorValue);
              const intensity = colorValue && max ? colorValue / max : 0;
              const percent = count && total ? Math.round((count / total) * 100) : 0;
              const fill = active ? PITCH_COLORS.active(intensity) : PITCH_COLORS.inactive;
              const labelX = zone.x + zone.w / 2;
              const labelY = zone.y + zone.h / 2;
              const roleY = labelY - (percent ? 3.2 : 0);
              const percentY = labelY + 4.6;
              return (
                <React.Fragment key={zone.code}>
                  <Rect
                    x={zone.x}
                    y={zone.y}
                    width={zone.w}
                    height={zone.h}
                    fill={fill}
                    stroke={PITCH_COLORS.line}
                    strokeWidth={0.42}
                  />
                  <SvgText
                    x={labelX}
                    y={roleY}
                    textAnchor="middle"
                    alignmentBaseline="middle"
                    fill={PITCH_COLORS.label}
                    fontSize="3.45"
                    fontWeight="900"
                  >
                    {zone.code}
                  </SvgText>
                  {percent ? (
                    <SvgText
                      x={labelX}
                      y={percentY}
                      textAnchor="middle"
                      alignmentBaseline="middle"
                      fill={PITCH_COLORS.percent}
                      fontSize="2.75"
                      fontWeight="900"
                    >
                      {percent} %
                    </SvgText>
                  ) : null}
                </React.Fragment>
              );
            })}
          </Svg>
        </View>
        <View style={styles.pitchDirectionSlot}>
          <View style={styles.pitchDirectionRail}>
            <Svg viewBox="0 0 10 48" width="100%" height="100%" preserveAspectRatio="none">
              <Line x1="5" y1="43" x2="5" y2="7" stroke={themeColor("rgba(148, 163, 184, 0.74)")} strokeWidth="0.7" strokeLinecap="round" />
              <Polygon points="5,4.4 3.45,8.6 6.55,8.6" fill={themeColor("rgba(148, 163, 184, 0.74)")} />
            </Svg>
          </View>
        </View>
      </View>
    </View>
  );
}

function PlayerCardBlock({ players }: Props) {
  const ads=useWorkspaceActionAd();
  const { t } = useTranslation();
  return (
    <View style={{ paddingHorizontal: 12, marginBottom: 12, gap: 10 }}>
      {ads.fallback}
      {players.map((p) => (
        <PlayerCard
          key={p.name}
          player={p}
          portfolio
          actionsInside
          onAddFavorite={async (player) => {
            try {
              let saved=false;
              await ads.run('savePlayer',async()=>{
                await addFavoritePlayer({
                  ...player.meta,
                  name: player.name,
                  nationality: player.meta?.nationality,
                  age: typeof player.meta?.age === 'number' ? player.meta.age : undefined,
                  potential:
                    typeof player.meta?.potential === 'number'
                      ? Math.round(player.meta.potential)
                      : undefined,
                  form:
                    typeof player.meta?.form === 'number'
                      ? Math.round(player.meta.form)
                      : undefined,
                  gender: player.meta?.gender,
                  height: typeof player.meta?.height === 'number' ? player.meta.height : undefined,
                  weight: typeof player.meta?.weight === 'number' ? player.meta.weight : undefined,
                  team: player.meta?.team,
                  league: player.meta?.league,
                  roles: player.meta?.roles ?? [],
                });
                saved=true;
              });
              return saved;
            } catch (e: any) {
              Alert.alert(t('addFavoriteFailed', 'Add failed'), String(e?.message || e));
              return false;
            }
          }}
        />
      ))}
    </View>
  );
}

function PitchMapBlock({ players }: Props) {
  const { t } = useTranslation();
  const { styles } = useThemedStyles(getModuleTheme);
  const pitchPlayers = players.filter(hasPitchMapData);
  if (!pitchPlayers.length) return null;
  return (
    <View style={{ paddingHorizontal: 12, marginBottom: 12, gap: 10 }}>
      {pitchPlayers.map((player) => (
        <View key={player.name} style={styles.chatPitch}><Text style={styles.pitchTitle}>{t('pitchMap', 'Pitch Map')}</Text><ChatPitchMap player={player} workspace /></View>
      ))}
    </View>
  );
}

function MetricsBlock({ players }: Props) {
  const { t } = useTranslation();

  return (
    <View style={{ paddingHorizontal: 12, marginBottom: 12, gap: 10 }}>
      {players.map((p) => {
        const gk = toSpiderPoints(p.stats, GK_METRICS);
        const shooting = toSpiderPoints(p.stats, SHOOTING_METRICS);
        const passing = toSpiderPoints(p.stats, PASSING_METRICS);
        const contrib = toSpiderPoints(p.stats, CONTRIBUTION_IMPACT_METRICS);
        const defending = toSpiderPoints(p.stats, DEFENDING_METRICS);
        const errors = toSpiderPoints(p.stats, ERRORS_DISCIPLINE_METRICS);

        const hasAny = !!(
          gk.length ||
          shooting.length ||
          passing.length ||
          contrib.length ||
          defending.length ||
          errors.length
        );

        if (!hasAny) return null;

        return (
          <View key={p.name} style={{ gap: 10 }}>
            {gk.length > 0 ? <SpiderChart title={t('chartGK', 'Goalkeeping')} points={gk} workspace /> : null}

            {contrib.length > 0 ? (
              <SpiderChart title={t('contribution_impact', 'Contribution & Impact')} points={contrib} workspace />
            ) : null}

            {shooting.length > 0 ? (
              <SpiderChart title={t('shooting', 'Shooting & Finishing')} points={shooting} workspace />
            ) : null}

            {passing.length > 0 ? (
              <SpiderChart title={t('passing', 'Passing & Delivery')} points={passing} workspace />
            ) : null}

            {defending.length > 0 ? (
              <SpiderChart title={t('defending', 'Defending')} points={defending} workspace />
            ) : null}

            {errors.length > 0 ? (
              <ErrorsDisciplineTiles
                title={t('errors_discipline', 'Errors & Discipline')}
                points={errors}
                collapsedCount={3}
                defaultCollapsed
                workspace
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function ChatVisualsBlockInner({ players, visualKind = 'full' }: Props) {
  if (visualKind === 'playerCard') return <PlayerCardBlock players={players} />;
  if (visualKind === 'pitchMap') return <PitchMapBlock players={players} />;
  if (visualKind === 'metrics') return <MetricsBlock players={players} />;

  return (
    <>
      <PlayerCardBlock players={players} />
      <PitchMapBlock players={players} />
      <MetricsBlock players={players} />
    </>
  );
}


export default React.memo(ChatVisualsBlockInner);


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {PITCH_COLORS} = colors;
  const {ACCENT, CARD, JADE, LINE, MUTED, PANEL, TEXT, themeColor} = colors;

  const styles = StyleSheet.create({
  chatPitch: {borderWidth:1,borderColor:LINE,backgroundColor:PANEL,padding:12,gap:10},
  pitchBubble: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: PANEL,
    padding: 12,
    gap: 10,
  },
  pitchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  categoryTitleFrame: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: ACCENT,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    gap: 8,
  },
  pitchTitle: {
    color: TEXT,
    fontSize: 16,
    fontWeight: '700',
  },
  pitchMapStage: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    gap: 7,
    transform: [{ translateX: 10 }],
  },
  pitchRoleList: {
    width: 72,
    gap: 5,
    alignItems: 'stretch',
    marginTop: 0,
  },
  pitchRolePill: {
    minHeight: 25,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: colors.mode === 'light' ? CARD : 'rgba(17, 24, 19, 0.86)',
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  pitchRoleCode: {
    color: ACCENT,
    fontSize: 11,
    fontWeight: '900',
  },
  pitchRolePct: {
    color: MUTED,
    fontSize: 10.5,
    fontWeight: '900',
  },
  workspaceMap: { gap: 10 },
  verticalWorkspaceMap: { flex: 1, minHeight: 0, justifyContent: 'center', width: '100%' },
  workspacePitch: { width: '100%', maxWidth: 520, alignSelf: 'center', aspectRatio: 100 / 56, backgroundColor: CARD, borderWidth: 1, borderColor: LINE, overflow: 'hidden' },
  workspaceRoleList: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  workspaceRolePill: { minHeight: 27, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 7, borderWidth: 1, borderColor: LINE, backgroundColor: CARD },
  workspaceRoleCode: { color: JADE, fontSize: 12, fontWeight: '600' },
  workspaceRolePct: { color: TEXT, fontSize: 12, fontVariant: ['tabular-nums'] },
  pitchMapWrap: {
    width: '58%',
    maxWidth: 232,
    aspectRatio: 0.56,
    overflow: 'hidden',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: themeColor('rgba(167,199,172,0.55)', 'border'),
    backgroundColor: themeColor('#092E19', 'surface'),
  },
  pitchDirectionSlot: {
    width: 72,
    alignItems: 'flex-start',
  },
  pitchDirectionRail: {
    width: 22,
    height: 178,
    marginTop: 0,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: CARD,
    overflow: 'hidden',
  },
});
  return {PITCH_COLORS, ACCENT, CARD, JADE, LINE, MUTED, PANEL, TEXT, styles, themeColor};
});
