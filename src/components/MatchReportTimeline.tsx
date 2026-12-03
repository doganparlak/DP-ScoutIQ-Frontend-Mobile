import type { MatchReportEvent, PostMatchCardData } from '@/services/matchPool';
import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import { ArrowRightLeft, CircleDot } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

function finite(value: number | string | null | undefined) {
  return value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
}

export default function MatchReportTimeline({ data, tr }: { data: PostMatchCardData; tr: boolean }) {
  const { styles, JADE, awayTone, eventAppearance } = useThemedStyles(getModuleTheme);
  const home = data.teams.find(team => team.location === 'home') ?? data.teams[0];
  const away = data.teams.find(team => team.location === 'away') ?? data.teams[1];
  const events = [...(data.events ?? [])].sort((a, b) => Number(a.minute) - Number(b.minute) ||
    Number(a.extra_minute ?? 0) - Number(b.extra_minute ?? 0) || Number(a.id) - Number(b.id));
  const homePossession = finite(home?.possession);
  const awayPossession = finite(away?.possession);
  const possessionTotal = (homePossession ?? 0) + (awayPossession ?? 0);

  return (
    <View style={styles.page}>
      {(homePossession != null || awayPossession != null) && (
        <View style={styles.panel}>
          <View style={styles.header}><Text style={styles.title}>{tr ? 'Topa Sahip Olma' : 'Ball Possession'}</Text></View>
          <View style={styles.possession}>
            <View style={styles.possessionRow}>
              <View style={styles.summary}>
                <Text style={styles.caption}>{home?.name}</Text>
                <Text style={[styles.percent, { color: JADE }]}>{homePossession == null ? '' : `${homePossession}%`}</Text>
              </View>
              <View style={[styles.summary, styles.alignRight]}>
                <Text style={styles.caption}>{away?.name}</Text>
                <Text style={[styles.percent, { color: awayTone }]}>{awayPossession == null ? '' : `${awayPossession}%`}</Text>
              </View>
            </View>
            {homePossession != null && awayPossession != null && possessionTotal > 0 && (
              <View style={styles.bar}>
                <View style={{ flex: Math.max(0, homePossession), backgroundColor: JADE }} />
                <View style={{ flex: Math.max(0, awayPossession), backgroundColor: awayTone }} />
              </View>
            )}
          </View>
        </View>
      )}

      <View style={styles.panel}>
        <View style={styles.header}><Text style={styles.title}>{tr ? 'Maç Olayları' : 'Match Events'}</Text></View>
        {!events.length && <Text style={styles.empty}>{tr ? 'Maç olayı bulunamadı.' : 'No match events available.'}</Text>}
        {events.map((event, index) => {
          const appearance = eventAppearance(event, tr);
          const team = event.team_name || data.teams.find(item => item.id === Number(event.team_id))?.name;
          const minute = event.minute == null ? '' : `${event.minute}${Number(event.extra_minute) > 0 ? `+${event.extra_minute}` : ''}′`;
          return (
            <View key={event.id ?? index} style={styles.eventRow}>
              <Text style={styles.minute}>{minute}</Text>
              <View style={styles.event}>
                <View style={styles.eventHeading}>
                  <View style={styles.eventIcon}>
                    {appearance.kind === 'card'
                      ? <View style={[styles.cardIcon, { backgroundColor: appearance.color }]} />
                      : appearance.kind === 'sub'
                        ? <ArrowRightLeft size={15} color={appearance.color} />
                        : appearance.kind === 'goal'
                          ? <Text style={styles.ball}>⚽</Text>
                          : <CircleDot size={13} color={appearance.color} />}
                  </View>
                  <Text style={[styles.eventLabel, { color: appearance.color }]}>{appearance.label}</Text>
                  {!!event.result && <Text style={styles.result}>{event.result}</Text>}
                </View>
                {!!(event.player_name || team) && <Text style={styles.player}>{event.player_name || team}</Text>}
                {!!event.related_player_name && <Text style={styles.caption}>
                  {appearance.kind === 'sub' ? (tr ? 'Çıkan' : 'Out') : (tr ? 'Asist' : 'Assist')} · {event.related_player_name}
                </Text>}
                {!!team && !!event.player_name && <Text style={styles.caption}>{team}</Text>}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const getModuleTheme = createThemedStyles(({ DANGER, JADE, LINE, MUTED, PANEL, RAIL, TEXT, themeColor }: ThemeColors) => {
  const awayTone = themeColor('#86AACC', 'text');
  function eventAppearance(event: MatchReportEvent, tr: boolean) {
    const type = (event.type || '').toLowerCase();
    if (Number(event.type_id) === 18 || type.includes('substitution')) return { label: tr ? 'Oyuncu Değişikliği' : 'Substitution', color: MUTED, kind: 'sub' };
    if (type.includes('yellow')) return { label: tr ? 'Sarı Kart' : event.type!, color: themeColor('#FACC15', 'text'), kind: 'card' };
    if (type.includes('red')) return { label: tr ? 'Kırmızı Kart' : event.type!, color: DANGER, kind: 'card' };
    if (type.includes('goal')) return { label: tr ? 'Gol' : event.type!, color: JADE, kind: 'goal' };
    if (type.includes('penalty')) return { label: tr ? 'Penaltı' : event.type!, color: JADE, kind: 'goal' };
    return { label: type.includes('var') ? 'VAR' : event.type || (tr ? 'Maç Olayı' : 'Event'), color: MUTED, kind: 'other' };
  }
  return {
    JADE, awayTone, eventAppearance,
    styles: StyleSheet.create({
      page: { gap: 12 },
      panel: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
      header: { padding: 13, backgroundColor: RAIL },
      title: { color: TEXT, fontSize: 15, fontWeight: '600' },
      possession: { padding: 13, gap: 10, borderTopWidth: StyleSheet.hairlineWidth, borderColor: LINE },
      possessionRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
      summary: { flex: 1, gap: 3 },
      alignRight: { alignItems: 'flex-end' },
      caption: { color: MUTED, fontSize: 12, lineHeight: 17 },
      percent: { fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'] },
      bar: { height: 7, flexDirection: 'row', backgroundColor: LINE },
      eventRow: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderColor: LINE },
      minute: { width: 59, color: TEXT, fontSize: 13, lineHeight: 18, fontWeight: '600', textAlign: 'center',
        paddingHorizontal: 4, paddingTop: 15, fontVariant: ['tabular-nums'] },
      event: { flex: 1, gap: 4, padding: 12, borderLeftWidth: StyleSheet.hairlineWidth, borderColor: LINE },
      eventHeading: { flexDirection: 'row', alignItems: 'center', gap: 6 },
      eventIcon: { width: 18, height: 19, alignItems: 'center', justifyContent: 'center' },
      cardIcon: { width: 9, height: 13, borderRadius: 1 },
      ball: { fontSize: 13 },
      eventLabel: { flex: 1, fontSize: 12, fontWeight: '600' },
      result: { color: TEXT, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
      player: { color: TEXT, fontSize: 15, lineHeight: 21, fontWeight: '600' },
      empty: { color: MUTED, fontSize: 13, lineHeight: 18, padding: 14 },
    }),
  };
});
