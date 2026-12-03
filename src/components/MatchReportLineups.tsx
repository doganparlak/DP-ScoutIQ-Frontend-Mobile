import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { ArrowDown,ArrowRightLeft,ArrowUp,Shield,Users } from 'lucide-react-native';
import { useState } from 'react';
import { Image,StyleSheet,Text,View } from 'react-native';
import { MatchReportSelector } from './MatchReportPlayerAnalysis';

import type { MatchReportLineup,PostMatchCardData } from '@/services/matchPool';
import ReportPlayerPortrait from './ReportPlayerPortrait';

// Same position grouping and shirt-number ordering as enterprise's LineupSection.
export function lineupPositionOrder(player: MatchReportLineup) {
  const value = (player.position_name || '').toLowerCase();
  if (player.position_id === 24 || value.includes('goalkeeper') || value.includes('kaleci')) return 0;
  if (player.position_id === 25 || value.includes('defender') || value.includes('back')) return 1;
  if (player.position_id === 26 || value.includes('midfielder') || value.includes('midfield')) return 2;
  if (player.position_id === 27 || value.includes('attacker') || value.includes('forward')) return 3;
  return 4;
}
function TeamLineup({ team, data, tr }: { team: PostMatchCardData['teams'][number]; data: PostMatchCardData; tr: boolean }) {
  const themed = useThemedStyles(getModuleTheme);
  const {ACCENT, MUTED, s} = themed;

  const [logoFailed, setLogoFailed] = useState(false);
  const home = team.location === 'home';
  const accent = ACCENT;
  const positions = tr ? ['Kaleci', 'Savunma', 'Orta Saha', 'Hücum', 'Oyuncu'] : ['Goalkeeper', 'Defender', 'Midfielder', 'Attacker', 'Player'];
  const lineups = data.lineups || [];
  const starters = lineups.filter(player => player.team_id === team.id && player.starter)
    .sort((a, b) => lineupPositionOrder(a) - lineupPositionOrder(b) || Number(a.jersey_number || 99) - Number(b.jersey_number || 99));
  const substitutions = (data.events || []).filter(event => Number(event.team_id) === team.id &&
    (Number(event.type_id) === 18 || (event.type || '').toLowerCase() === 'substitution'))
    .sort((a, b) => Number(a.minute) - Number(b.minute));
  const playerName = (id: number | null | undefined, name: string | null | undefined) => name || lineups.find(player => player.player_id === id)?.player_name || '—';
  return <View style={s.card}>
    <View style={s.hero}>
      <View style={s.teamRow}>
        <View style={s.logoFrame}>
          {team.image_url && !logoFailed ? <Image source={{ uri: team.image_url }} style={s.logo} resizeMode="contain" onError={() => setLogoFailed(true)} /> : <Shield size={34} color={accent} />}
        </View>
        <View style={s.teamInfo}>
          <Text style={[s.location, { color: accent }]}>{home ? tr ? 'Ev Sahibi' : 'Home' : tr ? 'Deplasman' : 'Away'}</Text>
          <Text style={s.teamName}>{team.name}</Text>
          <View style={s.formation}><Text style={s.formationLabel}>{tr ? 'Diziliş' : 'Formation'}</Text><Text style={[s.formationValue, { color: accent }]}>{team.formation ?? ''}</Text></View>
        </View>
      </View>
      {!!team.coach_name && <View style={s.coachRow}>
        <View style={s.teamInfo}>
          <Text style={s.formationLabel}>{tr ? 'Teknik Direktör' : 'Head Coach'}</Text>
          <Text style={s.coachName}>{team.coach_name}</Text>
        </View>
        <ReportPlayerPortrait workspace imageUrl={team.coach_image_url} accent={accent} size={48}/>
      </View>}
    </View>
    <View style={s.body}>
      <View style={s.sectionHeader}><Users size={16} color={accent} /><Text style={s.sectionTitle}>{tr ? 'Başlangıç Kadrosu' : 'Starting Lineup'}</Text><Text style={[s.count, { color: accent, backgroundColor: `${accent}18` }]}>{starters.length}</Text></View>
      {!starters.length && <Text style={s.empty}>{tr ? 'Kadro verisi bulunmuyor.' : 'No lineup data is available.'}</Text>}
      {positions.map((position, group) => {
        const players = starters.filter(player => lineupPositionOrder(player) === group);
        if (!players.length) return null;
        return <View key={position} style={s.group}>
          <View style={s.groupHeader}><Text style={[s.groupTitle, { color: accent }]}>{position}</Text><View style={[s.groupRule, { backgroundColor: `${accent}35` }]} /></View>
          {players.map((player, index) => <View key={`${player.player_id}-${index}`} style={s.playerRow}>
            <ReportPlayerPortrait workspace imageUrl={player.player_image_url} accent={accent} size={38}/>
            <View style={s.number}><Text style={[s.numberText, { color: accent }]}>{player.jersey_number}</Text></View>
            <Text style={s.playerName}>{player.player_name}</Text>
          </View>)}
        </View>;
      })}
      {substitutions.length > 0 && <View style={s.substitutions}>
        <View style={s.sectionHeader}><ArrowRightLeft size={16} color={accent} /><Text style={s.sectionTitle}>{tr ? 'Oyuncu Değişiklikleri' : 'Substitutions'}</Text><Text style={[s.count, { color: accent, backgroundColor: `${accent}18` }]}>{substitutions.length}</Text></View>
        {substitutions.map((event, index) => <View key={`${event.id || index}`} style={s.substitution}>
          <View style={s.minute}><Text style={[s.minuteText, { color: accent }]}>{event.minute != null ? `${event.minute}${event.extra_minute ? `+${event.extra_minute}` : ''}′` : ''}</Text></View>
          <View style={s.changes}>
            {([true, false] as const).map(incoming => {
              const color = incoming ? ACCENT : MUTED;
              const Icon = incoming ? ArrowUp : ArrowDown;
              return <View key={String(incoming)} style={s.change}>
                <Icon size={14} color={color} />
                <View style={s.changeInfo}><Text style={s.changeName}>{incoming ? playerName(event.player_id, event.player_name) : playerName(event.related_player_id, event.related_player_name)}</Text><Text style={[s.direction, { color }]}>{incoming ? tr ? 'Giren' : 'In' : tr ? 'Çıkan' : 'Out'}</Text></View>
              </View>;
            })}
          </View>
        </View>)}
      </View>}
    </View>
  </View>;
}
export default function MatchReportLineups({ data, tr }: { data: PostMatchCardData; tr: boolean }) {
  const themed = useThemedStyles(getModuleTheme);
  const {s, ACCENT} = themed;

  const [teamId, setTeamId] = useState<number>();
  const teams = [...data.teams].sort((a, b) => Number(a.location !== 'home') - Number(b.location !== 'home'));
  const team = teams.find(t => t.id === teamId) || teams[0];
  return (
    <View style={s.page}>
      <View style={s.selector}>
        <MatchReportSelector workspace tr={tr} label={tr ? 'Takım Seçimi' : 'Select Team'} value={team?.name ?? ''}
          options={teams.map(item => ({ id: item.id, name: item.name,
            detail: item.location === 'away' ? (tr ? 'Deplasman' : 'Away') : (tr ? 'Ev Sahibi' : 'Home'),
          }))} onSelect={setTeamId} accent={ACCENT} />
      </View>
      {team ? <TeamLineup key={team.id} team={team} data={data} tr={tr} />
        : <Text style={s.empty}>{tr ? 'Kadro verisi bulunmuyor.' : 'No lineup data is available.'}</Text>}
    </View>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {JADE: ACCENT, LINE, MUTED, PANEL, RAIL, TEXT} = colors;

  const s = StyleSheet.create({
  page: { gap: 12 }, selector: { padding: 13, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL }, card: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL, overflow: 'hidden' },
  hero: { padding: 14, gap: 12, backgroundColor: RAIL, borderBottomWidth: 1, borderBottomColor: LINE }, teamRow: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  logoFrame: { width: 68, height: 76, borderWidth: 1, borderColor: LINE, alignItems: 'center', justifyContent: 'center', backgroundColor: PANEL }, logo: { width: 52, height: 60 },
  coachRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: LINE, paddingTop: 10 },
  coachName: { color: TEXT, fontSize: 14, fontWeight: '800' },
  teamInfo: { flex: 1, minWidth: 0, gap: 7 }, location: { fontSize: 12, fontWeight: '600' }, teamName: { color: TEXT, fontSize: 19, fontWeight: '800' },
  formation: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', alignSelf: 'flex-start', gap: 9, borderWidth: 1, borderColor: LINE, paddingHorizontal: 9, paddingVertical: 6 }, formationLabel: { color: MUTED, fontSize: 10, fontWeight: '600' }, formationValue: { fontWeight: '800', fontSize: 14 },
  body: { padding: 13, gap: 9 }, sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 7 }, sectionTitle: { flex: 1, color: TEXT, fontSize: 12, fontWeight: '800' }, count: { fontSize: 11, fontWeight: '800', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10 },
  group: { gap: 7 }, groupHeader: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 8, marginBottom: 2 }, groupTitle: { fontSize: 11, fontWeight: '700' }, groupRule: { height: 1, flex: 1 },
  playerRow: { flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, borderColor: LINE, backgroundColor: RAIL, padding: 9 }, number: { width: 31, height: 31, borderWidth: 1, borderColor: LINE, alignItems: 'center', justifyContent: 'center' }, numberText: { fontSize: 12, fontWeight: '800' }, playerName: { flex: 1, color: TEXT, fontSize: 13, lineHeight: 19, fontWeight: '700' },
  substitutions: { borderTopWidth: 1, borderTopColor: LINE, paddingTop: 14, marginTop: 9, gap: 10 }, substitution: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, borderWidth: 1, borderColor: LINE, backgroundColor: RAIL }, minute: { width: 47, minHeight: 38, borderWidth: 1, borderColor: LINE, justifyContent: 'center', alignItems: 'center', paddingVertical: 5 }, minuteText: { fontSize: 12, fontWeight: '800' }, changes: { flex: 1, gap: 10 }, change: { flexDirection: 'row', alignItems: 'center', gap: 7 }, changeInfo: { flex: 1, gap: 2 }, changeName: { color: TEXT, fontSize: 12, fontWeight: '700', lineHeight: 18 }, direction: { fontSize: 9, fontWeight: '700' },
  empty: { color: MUTED, fontSize: 12, lineHeight: 20, paddingVertical: 18, textAlign: 'center' },
});
  return {ACCENT, MUTED, s};
});
