import type { PostMatchCardData } from '@/services/matchPool';
import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import ActionSpinner from './ActionSpinner';
import { MatchReportSelector } from './MatchReportPlayerAnalysis';
import { usePreMatchSection } from './PreMatchReportContext';
import TeamReportScoreFlow from './TeamReportScoreFlow';

export default function PreMatchScoreFlow({ data, tr }: { data: PostMatchCardData; tr: boolean }) {
  const { JADE, styles } = useThemedStyles(getModuleTheme);
  const [teamId, setTeamId] = useState<number>();
  const { result, error, onRetry } = usePreMatchSection('squad');
  if (error || !result) {
    return (
      <View style={styles.panel}>
        {!error && <ActionSpinner size={25} color={JADE} />}
        <Text style={styles.caption}>{error
          ? (tr ? 'Skor akışı yüklenemedi.' : 'Unable to load score flow.')
          : (tr ? 'Skor akışı yükleniyor…' : 'Loading score flow…')}</Text>
        {error && <Pressable accessibilityRole="button" style={styles.retry} onPress={onRetry}>
          <Text style={styles.retryText}>{tr ? 'Tekrar Dene' : 'Try Again'}</Text>
        </Pressable>}
      </View>
    );
  }

  const teams = [...data.teams].sort((a, b) => Number(a.location !== 'home') - Number(b.location !== 'home'));
  const team = teams.find(candidate => candidate.id === teamId) ?? teams[0];
  const sample = result.teams.find(entry => entry.team_id === team?.id);

  return (
    <View style={styles.page}>
      <View style={styles.panel}>
        <MatchReportSelector workspace tr={tr} label={tr ? 'Takım Seçimi' : 'Select Team'} value={team?.name ?? ''}
          imageUrl={team?.image_url} options={teams.map(item => ({
            id: item.id, name: item.name,
            detail: item.location === 'away' ? (tr ? 'Deplasman' : 'Away') : (tr ? 'Ev Sahibi' : 'Home'),
          }))} onSelect={setTeamId} accent={JADE} />
        {!!sample?.sample_size && <Text style={styles.caption}>
          {tr ? `Bu sezon · Son ${sample.sample_size} tamamlanmış maç` : `This season · Last ${sample.sample_size} completed matches`}
        </Text>}
      </View>
      {sample?.sample_size
        ? <TeamReportScoreFlow profile={sample.score_flow} tr={tr} />
        : <View style={styles.panel}><Text style={styles.caption}>
          {tr ? 'Bu sezon tamamlanmış maç bulunmuyor.' : 'No completed matches this season.'}
        </Text></View>}
    </View>
  );
}

const getModuleTheme = createThemedStyles(({ JADE, LINE, MUTED, PANEL, SELECTED }: ThemeColors) => ({
  JADE,
  styles: StyleSheet.create({
    page: { flexGrow: 1, gap: 12 },
    panel: { padding: 12, gap: 9, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    caption: { color: MUTED, fontSize: 12, lineHeight: 18 },
    retry: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 12,
      borderWidth: 1, borderColor: JADE, backgroundColor: SELECTED },
    retryText: { color: JADE, fontSize: 13, fontWeight: '600' },
  }),
}));
