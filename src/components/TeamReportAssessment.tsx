import { formatStoredReportMetric } from '@/utils/reportFormat';
import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import { hasNonZeroReportValue, matchMetricLabel } from '@/utils/matchReportMetrics';
import { teamFindingMetricLabel } from '@/utils/teamStyleMetricLabels';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import ActionSpinner from './ActionSpinner';
import TeamReportLockedDetail from './TeamReportLockedDetail';
import TeamReportMetricGrid from './TeamReportMetricGrid';

export type AssessmentProfile = {
  hasMoreThemes?: boolean;
  themes: {
    title: string;
    description?: string;
    relativeFallback?: boolean;
    metrics: { label: string; value: string; contributes?: boolean }[];
  }[];
};
export type TeamAssessment = { strengths: AssessmentProfile; weaknesses: AssessmentProfile };

export default function TeamReportAssessment({ tr, weak, profile, error, onRetry, free, onOpenPlans }: {
  tr: boolean;
  weak: boolean;
  profile?: AssessmentProfile;
  error: boolean;
  onRetry: () => void;
  free: boolean;
  onOpenPlans: () => void;
}) {
  const { JADE, styles } = useThemedStyles(getModuleTheme);
  const locale = tr ? 'tr' : 'en';

  if (!profile) {
    return error
      ? <View style={[styles.panel, styles.body]}>
        <Text style={styles.description}>{tr ? 'Analiz hazırlanamadı.' : 'Unable to prepare analysis.'}</Text>
        <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
          <Text style={{ color: JADE }}>{tr ? 'Tekrar Dene' : 'Retry'}</Text>
        </Pressable>
      </View>
      : <View style={styles.center}>
        <ActionSpinner size={28} color={JADE} />
        <Text style={styles.caption}>{tr ? 'Analiz hazırlanıyor…' : 'Preparing analysis…'}</Text>
      </View>;
  }

  if (!profile.themes.length) {
    const message = weak
      ? (tr ? 'Seçili maçlarda kriterleri karşılayan bir zayıf yön belirlenmedi.' : 'No weakness met the criteria in the selected matches.')
      : (tr ? 'Seçili maçlarda kriterleri karşılayan bir güçlü yön belirlenmedi.' : 'No strength met the criteria in the selected matches.');
    return <View style={[styles.panel, styles.body]}><Text style={styles.description}>{message}</Text></View>;
  }

  const hasSecondTopic = profile.hasMoreThemes ?? profile.themes.length > 1;
  const topicLabel = weak ? (tr ? 'Zayıf Yön' : 'Weakness') : (tr ? 'Güçlü Yön' : 'Strength');
  return (
    <View style={styles.page}>
      <Text style={styles.caption}>{tr
        ? 'Takım adetleri maç başına. Paylar ve oranlar kendi birimleriyle gösterilir.'
        : 'Team counts are per match. Shares and rates retain their units.'}</Text>
      {profile.themes.slice(0, free ? 1 : 2).map((topic, index) => (
        <View key={index} style={styles.panel}>
          <View style={styles.header}>
            <Text style={styles.kicker}>{topicLabel} {index + 1}</Text>
            <Text style={styles.title}>{matchMetricLabel(topic.title, locale)}</Text>
          </View>
          <View style={styles.body}>
            {!!topic.description && <Text style={styles.description}>{topic.description}{topic.relativeFallback && (tr
              ? ' Seçili maçlardaki göreli sıralamaya göre seçildi.'
              : ' Selected by relative ranking across the chosen matches.')}</Text>}
            <TeamReportMetricGrid metrics={topic.metrics
              .filter(metric => metric.contributes || hasNonZeroReportValue(metric.value))
              .slice(0, 4)
              .map(metric => ({
                label: teamFindingMetricLabel(metric.label, tr) ?? matchMetricLabel(metric.label, locale),
                value: formatStoredReportMetric(metric.value, tr),
              }))} />
          </View>
        </View>
      ))}
      {free && hasSecondTopic && <TeamReportLockedDetail tr={tr}
        kind={weak ? 'weaknesses' : 'strengths'} onOpenPlans={onOpenPlans}
        titleOverride={weak ? (tr ? '2. Zayıf Yön' : 'Second Weakness') : (tr ? '2. Güçlü Yön' : 'Second Strength')}
        messageOverride={tr ? 'İkinci değerlendirmeyi görmek için PLUS veya PRO’ya geç.' : 'Switch to PLUS or PRO to see the second finding.'} />}
    </View>
  );
}

const getModuleTheme = createThemedStyles(({ JADE, LINE, MUTED, PANEL, RAIL, TEXT }: ThemeColors) => ({
  JADE,
  styles: StyleSheet.create({
    page: { gap: 12 },
    panel: { backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
    header: { backgroundColor: RAIL, padding: 12, gap: 4, borderBottomWidth: 1, borderColor: LINE },
    body: { padding: 12, gap: 12 },
    description: { color: TEXT, fontSize: 14, lineHeight: 22 },
    caption: { color: MUTED, fontSize: 12, lineHeight: 18 },
    center: { padding: 24, alignItems: 'center', gap: 12 },
    retry: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
    kicker: { color: MUTED, fontSize: 12, fontWeight: '700' },
    title: { fontSize: 17, fontWeight: '600', color: TEXT },
  }),
}));
