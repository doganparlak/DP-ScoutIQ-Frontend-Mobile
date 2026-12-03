import { formatMatchScore } from '@/services/matchPool';
import type { MatchFixture, MatchSide, PostMatchCardData } from '@/services/matchPool';
import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import { matchDate } from '@/utils/matchReportDate';
import { matchStatusLabel } from '@/utils/matchStatus';
import { sportmonksLeagueImage, sportmonksTeamImage } from '@/utils/sportmonksImages';
import { Shield } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import MatchCrest from './MatchCrest';
import ReportPlayerPortrait from './ReportPlayerPortrait';

const WEATHER: Record<string, string> = {
  'clear sky': 'Açık', 'few clouds': 'Az Bulutlu', 'scattered clouds': 'Parçalı Bulutlu',
  'broken clouds': 'Çok Bulutlu', 'overcast clouds': 'Kapalı', 'light rain': 'Hafif Yağmurlu',
  'moderate rain': 'Yağmurlu', 'heavy intensity rain': 'Kuvvetli Yağmurlu', rain: 'Yağmurlu',
  snow: 'Karlı', mist: 'Puslu', fog: 'Sisli', thunderstorm: 'Gök Gürültülü Fırtına',
};

export function matchReportScore(fixture: MatchFixture, data?: PostMatchCardData | null) {
  const goals = (id: number | undefined) => data?.scores?.find(score =>
    score.description === 'CURRENT' && Number(score.participant_id) === id)?.score?.goals;
  const homeId = data?.teams.find(team => team.location === 'home')?.id ?? fixture.homeTeam.id;
  const awayId = data?.teams.find(team => team.location === 'away')?.id ?? fixture.awayTeam.id;
  return formatMatchScore(goals(homeId) ?? fixture.homeTeam.score, goals(awayId) ?? fixture.awayTeam.score);
}

export function FixtureReportIdentity({ fixture, tr, postMatch = false, score }: {
  fixture: MatchFixture;
  tr: boolean;
  postMatch?: boolean;
  score?: string;
}) {
  const { MUTED, styles } = useThemedStyles(getModuleTheme);
  return (
    <View style={styles.identity}>
      <View style={styles.identityCrests}>
        {[fixture.homeTeam, fixture.awayTeam].map((team, index) => (
          <View key={index} style={styles.smallCrest}>
            <MatchCrest imageUrl={team.imageUrl} fallback={sportmonksTeamImage(team.id)} size={19} placeholder={<Shield size={15} color={MUTED} />} />
          </View>
        ))}
      </View>
      <View style={styles.identityText}>
        <Text style={styles.caption}>{postMatch ? (tr ? 'Maç Sonu Raporu' : 'Post-Match Report') : (tr ? 'Maç Önü Raporu' : 'Pre-Match Report')}</Text>
        <Text style={styles.matchTitle} numberOfLines={2}>{fixture.homeTeam.name} – {fixture.awayTeam.name}</Text>
      </View>
      {!!score && <Text style={styles.pinnedScore} testID="post-match-pinned-score">{score}</Text>}
    </View>
  );
}

export default function FixtureReportCard({ data, fixture, tr, postMatch = false }: {
  data: PostMatchCardData;
  fixture: MatchFixture;
  tr: boolean;
  postMatch?: boolean;
}) {
  const { JADE, MUTED, styles } = useThemedStyles(getModuleTheme);
  const sides: { side: MatchSide; team?: PostMatchCardData['teams'][number]; role: string }[] = [
    { side: fixture.homeTeam, team: data.teams.find(team => team.location === 'home') ?? data.teams[0], role: tr ? 'Ev Sahibi' : 'Home' },
    { side: fixture.awayTeam, team: data.teams.find(team => team.location === 'away') ?? data.teams[1], role: tr ? 'Deplasman' : 'Away' },
  ];
  const league = data.league?.name || fixture.league.name;
  const kickoff = matchDate(data.fixture.starting_at || fixture.startingAt, tr);
  const status = matchStatusLabel(data.state ?? { name: fixture.state.name, short_name: fixture.state.code }, tr);
  const weather = data.weather?.description?.trim();
  const score = postMatch ? matchReportScore(fixture, data) : '';
  const facts = [
    { label: tr ? 'Sezon' : 'Season', value: data.season?.name },
    { label: tr ? 'Ülke' : 'Country', value: data.league?.country?.name || fixture.country.name },
    { label: tr ? 'Şehir' : 'City', value: data.venue?.city_name },
    { label: tr ? 'Stadyum' : 'Stadium', value: data.venue?.name },
    ...(postMatch && weather ? [{ label: tr ? 'Hava' : 'Weather', value: tr ? WEATHER[weather.toLowerCase()] ?? weather : weather }] : []),
  ].filter(fact => !!fact.value?.trim() && !/^[-–—]$/.test(fact.value.trim()));

  return (
    <View style={styles.page} testID={postMatch ? "post-match-card-workspace" : "pre-match-card-workspace"}>
      <View style={[styles.panel, styles.hero]}>
        {!!league && (
          <View style={styles.competition}>
            <MatchCrest imageUrl={fixture.league.imageUrl} fallback={sportmonksLeagueImage(fixture.league.id)}
              league size={21} testID="report-match-card-league-crest" />
            <Text style={styles.competitionText}>{league}</Text>
          </View>
        )}
        <View style={styles.matchup}>
          {sides.map(({ side, team, role }) => (
            <View key={role} style={styles.team}>
              <View style={styles.crest}>
                <MatchCrest imageUrl={team?.image_url || side.imageUrl} fallback={sportmonksTeamImage(side.id)} size={49} placeholder={<Shield size={32} color={MUTED} />} />
              </View>
              <Text style={styles.teamName}>{team?.name || side.name}</Text>
              <Text style={styles.caption}>{role}{team?.formation ? ` · ${team.formation}` : ''}</Text>
            </View>
          ))}
          {!!score && <View pointerEvents="none" style={styles.scoreSlot}><Text style={styles.score} testID="post-match-card-score">{score}</Text></View>}
        </View>
        {(!!kickoff || !!status) && (
          <View style={styles.kickoff}>
            {!!kickoff && <Text style={styles.kickoffDate}>{kickoff}</Text>}
            {!!status && <Text style={styles.status}>{status}</Text>}
          </View>
        )}
      </View>

      {facts.length > 0 && (
        <View style={styles.panel}>
          <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>{tr ? 'Maç Bilgileri' : 'Match Details'}</Text></View>
          {facts.map(({ label, value }) => (
            <View key={label} style={styles.fact}>
              <Text style={styles.caption}>{label}</Text>
              <Text style={styles.factValue}>{value}</Text>
            </View>
          ))}
        </View>
      )}

      {sides.some(({ team }) => !!team?.coach_name) && (
        <View style={styles.panel}>
          <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>{tr ? 'Teknik Direktörler' : 'Head Coaches'}</Text></View>
          <View style={styles.coaches}>
            {sides.map(({ team, role }) => (
              <View key={role} style={styles.coach}>
                {!!team?.coach_name && <>
                  <ReportPlayerPortrait workspace imageUrl={team.coach_image_url} accent={JADE} size={38} />
                  <View style={styles.coachText}>
                    <Text style={styles.caption}>{role}</Text>
                    <Text style={styles.coachName}>{team.coach_name}</Text>
                  </View>
                </>}
              </View>
            ))}
          </View>
        </View>
      )}
      <Text style={styles.brand}><Text style={styles.scout}>Scout</Text><Text style={styles.wise}>Wise</Text> {tr ? 'imzasıyla' : 'report'}</Text>
    </View>
  );
}

const getModuleTheme = createThemedStyles(({ JADE, LINE, MUTED, PANEL, RAIL, TEXT }: ThemeColors) => ({
  JADE, MUTED,
  styles: StyleSheet.create({
    identity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
    identityCrests: { flexDirection: 'row', gap: 3 },
    smallCrest: { width: 27, height: 30, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    identityText: { flex: 1, minWidth: 0, gap: 2 },
    matchTitle: { color: TEXT, fontSize: 15, lineHeight: 19, fontWeight: '600' },
    pinnedScore: { color: TEXT, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'], flexShrink: 0 },
    page: { flexGrow: 1, gap: 12 },
    panel: { backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
    hero: { flexGrow: 1, justifyContent: 'space-between', minHeight: 218 },
    competition: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7, padding: 12,
      backgroundColor: RAIL, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    competitionText: { flexShrink: 1, color: TEXT, fontSize: 13, fontWeight: '600' },
    matchup: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-evenly', padding: 16, gap: 10 },
    team: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6 },
    crest: { width: 65, height: 65, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: LINE, backgroundColor: RAIL },
    scoreSlot: { position: 'absolute', top: 32, left: '36%', right: '36%', alignItems: 'center' },
    score: { color: TEXT, fontSize: 25, lineHeight: 34, fontWeight: '700', fontVariant: ['tabular-nums'] },
    teamName: { color: TEXT, fontSize: 16, lineHeight: 21, fontWeight: '600', textAlign: 'center' },
    caption: { color: MUTED, fontSize: 12, lineHeight: 17 },
    kickoff: { alignItems: 'center', gap: 4, padding: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    kickoffDate: { color: TEXT, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
    status: { color: JADE, fontSize: 12, lineHeight: 17, fontWeight: '600' },
    sectionHeader: { paddingHorizontal: 13, paddingVertical: 11, backgroundColor: RAIL },
    sectionTitle: { color: TEXT, fontSize: 15, fontWeight: '600' },
    fact: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 15, paddingHorizontal: 13, minHeight: 40,
      paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    factValue: { flex: 1, color: TEXT, textAlign: 'right', fontSize: 14, lineHeight: 19, fontWeight: '600' },
    coaches: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    coach: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 11 },
    coachText: { flex: 1, gap: 2 },
    coachName: { color: TEXT, fontSize: 13, lineHeight: 17, fontWeight: '600' },
    brand: { color: MUTED, fontSize: 12, textAlign: 'center' },
    scout: { color: TEXT, fontWeight: '600' },
    wise: { color: JADE, fontWeight: '600' },
  }),
}));
