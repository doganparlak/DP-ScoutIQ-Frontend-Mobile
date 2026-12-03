import type { MatchPlayerPerspectives, PostMatchCardData } from '@/services/matchPool';
import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import { numeric, playerValue, positionOrder } from '@/utils/matchReportPlayers';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { MatchReportSelector } from './MatchReportPlayerAnalysis';
import { MatchReportStatus } from './MatchReportWorkspace';
import ReportPlayerPortrait from './ReportPlayerPortrait';
import TeamReportLockedDetail from './TeamReportLockedDetail';

export default function MatchReportPlayerPerspectives({ data, tr, analysis, loading, error, onRetry, free, onOpenPlans }: {
  data: PostMatchCardData;
  tr: boolean;
  analysis?: MatchPlayerPerspectives;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  free: boolean;
  onOpenPlans: () => void;
}) {
  const { JADE, styles } = useThemedStyles(getModuleTheme);
  const [selectedId, setSelectedId] = useState<number>();
  const teams = [...data.teams].sort((a, b) => Number(a.location !== 'home') - Number(b.location !== 'home'));
  const team = teams.find(item => item.id === selectedId) ?? teams[0];
  const insights = (analysis?.teams[String(team?.id)] ?? []).slice(0, 3);
  const ratingFormat = new Intl.NumberFormat(tr ? 'tr-TR' : 'en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <View style={styles.page}>
      <View style={styles.controls}>
        <MatchReportSelector workspace tr={tr} label={tr ? 'Takım Seçimi' : 'Select Team'} value={team?.name ?? ''}
          imageUrl={team?.image_url} options={teams.map(item => ({
            id: item.id, name: item.name,
            detail: item.location === 'away' ? (tr ? 'Deplasman' : 'Away') : (tr ? 'Ev Sahibi' : 'Home'),
          }))} onSelect={setSelectedId} accent={JADE} />
      </View>
      {(loading || error) && <MatchReportStatus
        message={error ? (tr ? 'Oyuncu analizi şu anda yüklenemedi.' : 'Player analysis could not be loaded.')
          : (tr ? 'Oyuncu analizi hazırlanıyor…' : 'Preparing player analysis…')}
        retryLabel={tr ? 'Tekrar Dene' : 'Try Again'} onRetry={error ? onRetry : undefined} />}
      {!loading && !error && !insights.length && <View style={styles.controls}>
        <Text style={styles.caption}>{tr ? 'Seçim için yeterli oyuncu verisi bulunmuyor.' : 'Insufficient player data for selection.'}</Text>
      </View>}
      {!loading && !error && insights.map((insight, index) => {
        const development = insight.selection_type === 'development';
        const standoutIndex = insights.slice(0, index + 1).filter(item => item.selection_type !== 'development').length - 1;
        if (free && !development && standoutIndex === 1) {
          return <TeamReportLockedDetail key="locked-second-standout" tr={tr} kind="secondStandout" onOpenPlans={onOpenPlans} />;
        }
        const player = data.lineups.find(item => Number(item.player_id) === Number(insight.player_id) && item.team_id === team?.id);
        const role = player ? positionOrder(player) : 4;
        const position = (tr ? ['Kaleci', 'Savunma', 'Orta Saha', 'Hücum'] : ['Goalkeeper', 'Defender', 'Midfielder', 'Attacker'])[role];
        const rating = numeric(insight.rating ?? (player && playerValue(player, 'Rating')));
        const minutes = player ? numeric(playerValue(player, 'Minutes Played')) : null;
        return (
          <View key={insight.player_id ?? index} style={styles.panel}>
            <View style={styles.cardHeading}>
              <Text style={styles.caption}>{development ? (tr ? 'Gelişime Açık Oyuncu' : 'Development Player') : (tr ? 'Öne Çıkan Oyuncu' : 'Standout Player')}</Text>
            </View>
            <View style={styles.playerRow}>
              <ReportPlayerPortrait workspace imageUrl={player?.player_image_url} accent={JADE} size={49} />
              <View style={styles.details}>
                <Text style={styles.name}>{insight.player_name ?? player?.player_name}</Text>
                {!!position && <Text style={styles.caption}>{position}</Text>}
              </View>
              {rating != null && <View style={styles.rating}>
                <Text style={styles.ratingValue}>{ratingFormat.format(rating)}</Text>
                <Text style={styles.caption}>{tr ? 'Puan' : 'Rating'}</Text>
              </View>}
            </View>
            {minutes != null && <View style={styles.minutes}>
              <Text style={styles.caption}>{tr ? 'Oynanan Süre' : 'Time Played'}</Text>
              <Text style={styles.minuteValue}>{minutes} {tr ? 'dk.' : 'min'}</Text>
            </View>}
          </View>
        );
      })}
    </View>
  );
}

const getModuleTheme = createThemedStyles(({ JADE, LINE, MUTED, PANEL, RAIL, TEXT }: ThemeColors) => ({
  JADE,
  styles: StyleSheet.create({
    page: { gap: 12 },
    controls: { padding: 12, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    panel: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    cardHeading: { paddingHorizontal: 13, paddingVertical: 9, backgroundColor: RAIL, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    caption: { color: MUTED, fontSize: 12, lineHeight: 17 },
    playerRow: { flexDirection: 'row', alignItems: 'center', padding: 13, gap: 12 },
    details: { flex: 1, gap: 4 },
    name: { color: TEXT, fontSize: 16, lineHeight: 21, fontWeight: '600' },
    rating: { borderLeftWidth: 1, borderColor: LINE, paddingLeft: 10, gap: 3, alignItems: 'flex-end' },
    ratingValue: { color: JADE, fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'] },
    minutes: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12,
      borderTopWidth: StyleSheet.hairlineWidth, borderColor: LINE, gap: 8 },
    minuteValue: { color: TEXT, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  }),
}));
