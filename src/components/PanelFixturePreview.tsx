import { getDailyFixtures, isLiveMatch, matchSaveType, matchScore, matchStateLabel, type MatchFixture } from '@/services/matchPool';
import { createThemedStyles, useThemedStyles } from '@/theme';
import { dailyFixtureKickoff, localDay, orderDailyCompetitions } from '@/utils/dailyFixtureOrder';
import { sportmonksLeagueImage, sportmonksTeamImage } from '@/utils/sportmonksImages';
import { tableCellValue } from '@/utils/tableCellValue';
import { useFocusEffect } from '@react-navigation/native';
import { ChevronRight } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import MatchCrest from './MatchCrest';

const isInPlay = (fixture: MatchFixture) => matchSaveType(fixture) !== 'post_match' && isLiveMatch(fixture);

export default function PanelFixturePreview({ tr, onOpen, onOpenAll }: {
  tr: boolean;
  onOpen: (fixture: MatchFixture) => void;
  onOpenAll: () => void;
}) {
  const { styles, JADE, MUTED } = useThemedStyles(getStyles);
  const [preview, setPreview] = useState<{ fixtures: MatchFixture[]; stale: boolean } | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    const today = localDay();
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul';
    setFailed(false);
    void getDailyFixtures(today, timezone).then(result => {
      if (!active) return;
      const now = Date.now();
      const ordered = orderDailyCompetitions(result.fixtures, new Set(), tr ? 'tr-TR' : 'en-GB')
        .flatMap(section => section.data);
      const live = ordered.filter(isInPlay);
      const upcoming = ordered.filter(fixture =>
        matchSaveType(fixture) === 'pre_match' && dailyFixtureKickoff(fixture).getTime() >= now);
      const priority = [...live, ...upcoming];
      const prioritizedIds = new Set(priority.map(fixture => fixture.fixtureId));
      const fixtures = [...priority, ...ordered.filter(fixture => !prioritizedIds.has(fixture.fixtureId))].slice(0, 3);
      setPreview({ fixtures, stale: result.stale });
    }).catch(() => {
      if (active) {
        setPreview(null);
        setFailed(true);
      }
    });
    return () => { active = false; };
  }, [tr]));

  return (
    <View style={styles.section} testID="panel-fixture-preview">
      <View style={styles.headingRow}>
        <Text accessibilityRole="header" style={styles.heading}>{tr ? 'Günün Maçları' : 'Today’s Matches'}</Text>
        <Pressable testID="panel-preview-view-all" accessibilityRole="button"
          accessibilityLabel={tr ? 'Günün tüm maçları' : 'All of today’s matches'}
          onPress={onOpenAll} style={({ pressed }) => [styles.all, pressed && styles.pressed]}>
          <Text style={styles.link}>{tr ? 'Tümü' : 'View all'}</Text>
          <ChevronRight size={14} color={JADE} />
        </Pressable>
      </View>
      <View style={styles.panel}>
        {!preview && !failed ? <ActivityIndicator color={JADE} style={styles.loading}
          accessibilityLabel={tr ? 'Maçlar yükleniyor' : 'Loading matches'} />
          : !preview?.fixtures.length ? (
            <Text style={styles.empty}>{failed
              ? (tr ? 'Günün maçları şu anda yüklenemedi.' : 'Today’s matches are temporarily unavailable.')
              : (tr ? 'Bugün listelenen maç yok.' : 'No matches are listed for today.')}</Text>
          ) : preview.fixtures.map((fixture, index) => {
            const upcoming = matchSaveType(fixture) === 'pre_match';
            const kickoff = dailyFixtureKickoff(fixture);
            const scoreOrTime = upcoming && Number.isFinite(kickoff.getTime())
              ? kickoff.toLocaleTimeString(tr ? 'tr-TR' : 'en-GB', { hour: '2-digit', minute: '2-digit' })
              : matchScore(fixture);
            const state = tableCellValue(matchStateLabel(fixture, tr));
            const live = isInPlay(fixture);
            return (
              <Pressable key={fixture.fixtureId} testID={`panel-match-${fixture.fixtureId}`}
                accessibilityRole="button"
                onPress={() => onOpen(fixture)}
                style={({ pressed }) => [styles.fixture, index > 0 && styles.divider, pressed && styles.pressed]}>
                <View style={styles.fixtureText}>
                  <View style={styles.league}>
                    <MatchCrest imageUrl={fixture.league.imageUrl} fallback={sportmonksLeagueImage(fixture.league.id)} league size={15} />
                    <Text style={styles.muted}>{fixture.league.name}</Text>
                  </View>
                  {[fixture.homeTeam, fixture.awayTeam].map((team, side) => (
                    <View key={side} style={styles.team}>
                      <MatchCrest imageUrl={team.imageUrl} fallback={sportmonksTeamImage(team.id)} />
                      <Text style={styles.teamName}>{team.name}</Text>
                    </View>
                  ))}
                </View>
                <View style={styles.status}>
                  {!!scoreOrTime && <Text style={[styles.score, live && styles.live]}>{scoreOrTime}</Text>}
                  {!!state && <Text style={[styles.muted, styles.statusLabel, live && styles.live]}>{state}</Text>}
                </View>
                <ChevronRight size={15} color={MUTED} />
              </Pressable>
            );
          })}
        {preview?.stale && preview.fixtures.length > 0 && <Text style={[styles.muted, styles.cacheNotice]}>
          {tr ? 'Son kaydedilen maç bilgileri' : 'Last saved match information'}
        </Text>}
      </View>
    </View>
  );
}

const getStyles = createThemedStyles(({ JADE, LINE, MUTED, PANEL, SELECTED, TEXT }) => ({
  JADE, MUTED,
  styles: StyleSheet.create({
    section: { gap: 4 },
    headingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    heading: { flex: 1, color: TEXT, fontSize: 16, fontWeight: '600' },
    all: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 4 },
    link: { color: JADE, fontSize: 12, fontWeight: '600' },
    panel: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    loading: { minHeight: 66 },
    empty: { color: MUTED, fontSize: 13, padding: 14 },
    fixture: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 },
    divider: { borderTopWidth: 1, borderColor: LINE },
    fixtureText: { flex: 1, minWidth: 0, gap: 4 },
    league: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
    team: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    teamName: { flexShrink: 1, color: TEXT, fontSize: 13, fontWeight: '600' },
    muted: { flexShrink: 1, color: MUTED, fontSize: 11 },
    status: { alignItems: 'flex-end', maxWidth: '30%', gap: 3 },
    statusLabel: { textAlign: 'right' },
    score: { color: TEXT, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
    live: { color: JADE },
    cacheNotice: { paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, borderColor: LINE },
    pressed: { backgroundColor: SELECTED },
  }),
}));
