import { ROLE_PICKER_ORDER, rolePickerCode } from '@/services/api';
import { getSeasonPlayerRows } from '@/services/seasonData';
import { createThemedStyles, useThemedStyles } from '@/theme';
import { cleanImageUrl, sportmonksLeagueImage, sportmonksTeamImage } from '@/utils/sportmonksImages';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { SearchResultRow } from './CandidatePlayers';
import { roleDistribution } from './comparisonAppearance';
import MatchCrest from './MatchCrest';

function SlotPortrait({ name, uri, league }: { name: string; uri?: string; league: boolean }) {
  const { styles } = useThemedStyles(getStyles);
  const [failed, setFailed] = useState(false);
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  return (
    <View style={[styles.portrait, league && styles.leaguePortrait]}>
      {uri && !failed
        ? <Image source={{ uri }} accessible={false} resizeMode="contain" style={styles.image} onError={() => setFailed(true)} />
        : <Text style={styles.initials}>{initials}</Text>}
    </View>
  );
}

function SlotLeagueCrest({ imageUrl, leagueId, leagueName, playerId, teamId }: {
  imageUrl?: string;
  leagueId?: number;
  leagueName?: string;
  playerId?: number;
  teamId?: number;
}) {
  const knownImage = cleanImageUrl(imageUrl);
  const knownFallback = sportmonksLeagueImage(leagueId);
  const [resolved, setResolved] = useState<{ imageUrl?: string; fallback?: string }>();
  useEffect(() => {
    if (knownImage || knownFallback || !playerId || !leagueName) return;
    let active = true;
    const name = leagueName.trim().toLowerCase();
    void getSeasonPlayerRows(playerId).then(({ rows }) => {
      if (!active) return;
      const matching = rows.filter(row => row.leagueName.trim().toLowerCase() === name && row.leagueId > 0);
      const clubMatches = matching.filter(row => row.teamId === teamId);
      const candidates = clubMatches.length ? clubMatches : matching;
      const leagueIds = new Set(candidates.map(row => row.leagueId));
      if (leagueIds.size !== 1) return;
      setResolved({
        imageUrl: candidates.map(row => cleanImageUrl(row.leagueImagePath)).find(Boolean),
        fallback: sportmonksLeagueImage(candidates[0].leagueId),
      });
    }).catch(() => {});
    return () => { active = false; };
  }, [knownImage, knownFallback, playerId, leagueName, teamId]);

  return <MatchCrest
    imageUrl={knownImage ?? (knownFallback ? undefined : resolved?.imageUrl)}
    fallback={knownFallback ?? resolved?.fallback}
    league
    size={14}
    testID="workspace-matchup-league-crest"
  />;
}

export default function MatchupSelectionPanel({
  rows, sources, onRemove, onCompare, loading, tr, shortcuts, controls, removeLocked = false, compareLocked = false,
}: {
  rows: (SearchResultRow | null)[];
  sources: Record<string, string>;
  onRemove: (index: number) => void;
  onCompare: () => void;
  loading: boolean;
  tr: boolean;
  shortcuts: { key: string; label: string; onPress: () => void }[];
  controls?: ReactNode;
  removeLocked?: boolean;
  compareLocked?: boolean;
}) {
  const { styles, JADE } = useThemedStyles(getStyles);
  const count = rows.filter(Boolean).length;
  const canCompare = count >= 2 && !loading && !compareLocked;
  const compareLabel = tr ? 'Karşılaştır' : 'Compare';
  return (
    <View style={styles.panel} testID="matchup-selection">
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.heading}>{tr ? 'Karşılaştırma Seçimi' : 'Comparison Selection'}</Text>
        {count > 0 && <Text style={styles.count}>{count}/4</Text>}
        <Pressable testID="workspace-matchup-launch" accessibilityRole="button" accessibilityLabel={compareLabel}
          accessibilityState={{ disabled: !canCompare, busy: loading }} disabled={!canCompare}
          onPress={onCompare} style={({ pressed }) => [styles.button, !canCompare && !loading && styles.disabled, pressed && styles.pressed]}>
          <Text style={[styles.buttonLabel, loading && styles.loadingLabel]}>{compareLabel}</Text>
          {loading && <ActivityIndicator size="small" color={JADE} style={StyleSheet.absoluteFill} />}
        </Pressable>
      </View>
      <View style={styles.body}>
        {rows.map((row, index) => {
          if (!row) return null;
          const { player } = row;
          const meta = player.meta;
          const league = player.entityType === 'league';
          const team = cleanImageUrl(meta?.teamLogoUrl) || sportmonksTeamImage(meta?.teamId);
          const competition = cleanImageUrl(meta?.leagueLogoUrl) || sportmonksLeagueImage(meta?.leagueId);
          const photo = league ? cleanImageUrl(meta?.imageUrl) || competition : cleanImageUrl(meta?.imageUrl);
          const roles = roleDistribution(player);
          const filteredLeague = league && Boolean(meta?.leagueFilters?.positions.length);
          const allLeagueRoles = league && !filteredLeague
            && ROLE_PICKER_ORDER.every(code => roles.some(role => role.role === code));
          const showRoleShares = !league || filteredLeague;
          const rolesLabel = allLeagueRoles ? (tr ? 'Tüm mevkiler' : 'All positions')
            : roles.map(({ role, pct }) => showRoleShares && pct != null ? `${role} ${pct}%` : role).join(' · ')
              || rolePickerCode(meta?.primaryPositionCode);
          const source = league ? [tr ? 'Lig referansı' : 'League benchmark', meta?.nationality].filter(Boolean).join(' · ')
            : player.entityType === 'season' ? undefined : sources[row.id] || (tr ? 'Tüm veriler · Son 1 yıl' : 'All data · Last year');
          return (
            <View key={row.id} style={styles.slot} testID={`workspace-matchup-slot-${index + 1}`}>
              <View style={styles.identity}>
                <SlotPortrait key={photo} name={player.name} uri={photo} league={league} />
                <View style={styles.copy}>
                  <Text style={styles.name}>{player.name}</Text>
                  {!league && !!meta?.team && <View style={styles.entity}>
                    <MatchCrest imageUrl={team} size={14} />
                    <Text style={styles.meta}>{meta.team}</Text>
                  </View>}
                  {!league && !!(meta?.league || meta?.seasonName) && <View style={styles.entity}>
                    <SlotLeagueCrest
                      key={JSON.stringify([meta?.sportmonksId, meta?.league, meta?.teamId])}
                      imageUrl={meta?.leagueLogoUrl}
                      leagueId={meta?.leagueId}
                      leagueName={meta?.league}
                      playerId={player.entityType === 'season' ? undefined : meta?.sportmonksId}
                      teamId={meta?.teamId}
                    />
                    <Text style={styles.meta}>{[meta.league, meta.seasonName].filter(Boolean).join(' · ')}</Text>
                  </View>}
                  {!!source && <Text style={styles.meta}>{source}</Text>}
                </View>
                <Pressable testID={`workspace-matchup-remove-${index + 1}`} accessibilityRole="button"
                  accessibilityLabel={tr ? `${player.name} seçimini kaldır` : `Remove ${player.name}`}
                  disabled={removeLocked} onPress={() => onRemove(index)} style={[styles.remove, removeLocked && styles.disabled]}>
                  <Text style={styles.meta}>{tr ? 'Çıkar' : 'Remove'}</Text>
                </Pressable>
              </View>
              {!!rolesLabel && <Text style={styles.roles}>{rolesLabel}</Text>}
            </View>
          );
        })}
        {count < 2 && <Text style={styles.meta}>{count === 1
          ? (tr ? 'Karşılaştırmak için bir kayıt daha ekle.' : 'Add one more entry to compare.')
          : (tr ? 'Oyuncu, sezon veya lig kartından Eşleşme’ye dokunarak kayıt ekle.' : 'Use Matchup on a player, season, or league card to add an entry.')}</Text>}
        {count < 4 && (
          <View style={styles.shortcuts}>
            {shortcuts.map(item => (
              <Pressable key={item.key} testID={`workspace-matchup-browse-${item.key}`} accessibilityRole="button"
                onPress={item.onPress} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
                <Text style={styles.buttonLabel}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {controls}
      </View>
    </View>
  );
}

const getStyles = createThemedStyles(({ CARD, JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT }) => {
  return { JADE, styles: StyleSheet.create({
    panel: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: RAIL, borderBottomWidth: 1, borderColor: LINE },
    heading: { flex: 1, color: TEXT, fontWeight: '600', fontSize: 16 },
    count: { color: MUTED, fontSize: 12, fontVariant: ['tabular-nums'] },
    loadingLabel: { opacity: 0 },
    disabled: { opacity: 0.5 },
    pressed: { opacity: 0.72 },
    body: { padding: 12, gap: 10 },
    slot: { padding: 10, gap: 8, backgroundColor: CARD, borderWidth: 1, borderColor: LINE },
    identity: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
    portrait: { width: 44, height: 44, backgroundColor: PANEL, borderWidth: 1, borderColor: LINE, alignItems: 'center', justifyContent: 'center' },
    leaguePortrait: { backgroundColor: '#F3F6F7' },
    image: { width: '100%', height: '100%' },
    initials: { color: JADE, fontWeight: '600' },
    copy: { flex: 1, minWidth: 0, gap: 4 },
    entity: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    name: { color: TEXT, fontSize: 14, fontWeight: '700' },
    meta: { color: MUTED, fontSize: 12, lineHeight: 16, flexShrink: 1 },
    remove: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    roles: { color: MUTED, fontSize: 11, paddingTop: 6, borderTopWidth: 1, borderColor: LINE },
    shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: LINE, backgroundColor: SELECTED },
    buttonLabel: { color: JADE, fontSize: 12, fontWeight: '600' },
  }) };
});
