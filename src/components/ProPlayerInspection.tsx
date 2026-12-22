import { getProPlayerPercentiles } from '@/services/api';
import { createThemedStyles, useThemedStyles } from '@/theme';
import {
  CONTRIBUTION_IMPACT_METRICS, DEFENDING_METRICS, ERRORS_DISCIPLINE_METRICS, GK_METRICS,
  PASSING_METRICS, SHOOTING_METRICS, toSpiderPoints, type EnterpriseMetricUnit,
} from '@/utils/proSpiderRanges';
import { reportPercentileCompetition, reportPercentileRows, type DomesticPercentiles } from '@/utils/reportPercentiles';
import { careerMetricTitle } from '@/utils/seasonData';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { PlayerPitchMap } from './PlayerPitchMap';
import LeaguePlayerCardModal from './LeaguePlayerCardModal';
import ProMetricChart from './ProMetricChart';
import ReportPercentileTiles, { ReportPercentileScopeSwitch } from './ReportPercentileTiles';
import { TutorialPageGuide } from './Tutorial';
import type { ProInspection } from './ProWorkspaceControls';

const categories = [
  { key: 'contribution_impact', metrics: CONTRIBUTION_IMPACT_METRICS },
  { key: 'goalkeeping', metrics: GK_METRICS },
  { key: 'shooting', metrics: SHOOTING_METRICS },
  { key: 'passing', metrics: PASSING_METRICS },
  { key: 'defending', metrics: DEFENDING_METRICS },
  { key: 'errors_discipline', metrics: ERRORS_DISCIPLINE_METRICS },
] as const;

export default function ProPlayerInspection({ guideActive = true, value, onCheckFit, onFindSimilar }: {
  guideActive?: boolean; value: ProInspection; onCheckFit: () => void; onFindSimilar: () => void;
}) {
  const { styles, JADE } = useThemedStyles(getStyles);
  const { t, i18n } = useTranslation();
  const tr = i18n.language.startsWith('tr');
  const player = value.entry.player;
  const playerId = value.entry.id;
  const [unitsByCategory, setUnitsByCategory] = React.useState<Record<string, EnterpriseMetricUnit>>({});
  const [scope, setScope] = React.useState('annual');
  const [role, setRole] = React.useState('');
  const [attempt, setAttempt] = React.useState(0);
  const [percentileResult, setPercentileResult] = React.useState<{ playerId: string; attempt: number; data?: DomesticPercentiles; error?: boolean }>();

  React.useEffect(() => {
    setScope('annual');
    setRole('');
    setUnitsByCategory({});
  }, [playerId]);
  React.useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    getProPlayerPercentiles(playerId, controller.signal)
      .then(data => {
        if (!Array.isArray(data.competitions)) throw new Error('Invalid percentile data');
        if (active) setPercentileResult({ playerId, attempt, data });
      })
      .catch(() => { if (active) setPercentileResult({ playerId, attempt, error: true }); })
      .finally(() => clearTimeout(timeout));
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [playerId, attempt]);

  const currentPercentiles = percentileResult?.playerId === playerId && percentileResult.attempt === attempt ? percentileResult : undefined;
  const percentileData = currentPercentiles?.data;
  const leagueOptions = (percentileData?.competitions ?? []).filter(league =>
    categories.some(({ key, metrics }) => reportPercentileRows(league, '', key, 'per90', metrics, percentileData?.minimumMinutes).rows.length > 0),
  );
  const competition = reportPercentileCompetition(percentileData, scope);
  const source = value.sourceStats ?? player.stats;
  const averageMinutes = toSpiderPoints(source, ['Minutes Played'])[0]?.value;
  const matchCount = value.matchCount || toSpiderPoints(source, ['Match Count'])[0]?.value;
  const units = [
    { key: 'perMatch', label: tr ? 'Maç Başı' : 'Per Match', available: true },
    { key: 'per90', label: tr ? '90 Dakika' : 'Per 90', available: (averageMinutes ?? 0) > 0 },
    { key: 'total', label: tr ? 'Toplam' : 'Total', available: (matchCount ?? 0) > 0 },
  ] as const;

  const metricSections = categories.flatMap(category => {
    const availableUnits = competition ? units.filter(unit =>
      reportPercentileRows(competition, role, category.key, unit.key, category.metrics, percentileData?.minimumMinutes).rows.length > 0,
    ) : units;
    const preferred = unitsByCategory[category.key] ?? 'per90';
    const unit = availableUnits.find(item => item.key === preferred && (competition || item.available))
      ?? availableUnits.find(item => competition || item.available);
    if (!unit) return [];
    const points = competition ? [] : toSpiderPoints(source, category.metrics, {
      unit: unit.key, matchCount, averageMinutes,
    }).filter(point => Number.isFinite(point.value) && point.value !== 0);
    if (!competition && !points.length) return [];
    return [{ ...category, availableUnits, unit: unit.key, points }];
  });

  const hasPositions = Object.values(player.meta?.positionCounts ?? {}).some(count => count > 0)
    || Boolean(player.meta?.positionNamesSeen?.length);

  return (
    <View style={styles.page} testID="pro-player-inspection">
      <TutorialPageGuide page="proInspect" frame={0} enabled={guideActive} />
      <View style={styles.panel}>
        <View style={styles.header}><Text accessibilityRole="header" style={styles.heading}>{t('playerCard', 'Player Card')}</Text></View>
        <View style={styles.cardBody}>
          <LeaguePlayerCardModal inline workspace proMode onFindSimilar={onFindSimilar}
            initialEntry={value.entry} onCheckFit={onCheckFit} onClose={() => {}} />
        </View>
      </View>
      {hasPositions && (
        <View style={styles.panel}>
          <View style={styles.header}><Text accessibilityRole="header" style={styles.heading}>{t('pitchMap', 'Pitch Map')}</Text></View>
          <View style={styles.body}><PlayerPitchMap player={player} workspace /></View>
        </View>
      )}
      <TutorialPageGuide page="proInspect" frame={1} enabled={guideActive} />
      {(!currentPercentiles || currentPercentiles.error || leagueOptions.length > 0) && (
        <View style={styles.panel}>
          <View style={styles.header}><Text accessibilityRole="header" style={styles.heading}>{tr ? 'Veri Kapsamı' : 'Data Scope'}</Text></View>
          <View style={styles.body}>
            {!currentPercentiles ? <View style={styles.status}>
              <ActivityIndicator color={JADE} size="small" />
              <Text style={styles.note}>{tr ? 'Lig verileri yükleniyor…' : 'Loading league data…'}</Text>
            </View> : currentPercentiles.error ? <View style={styles.status}>
              <Text style={styles.note}>{tr ? 'Lig verileri yüklenemedi.' : 'League data could not be loaded.'}</Text>
              <Pressable accessibilityRole="button" onPress={() => setAttempt(previous => previous + 1)} style={styles.retry}>
                <Text style={styles.retryText}>{tr ? 'Yeniden dene' : 'Retry'}</Text>
              </Pressable>
            </View> : <ReportPercentileScopeSwitch workspace competitions={leagueOptions} scope={scope} onChange={next => { setRole(''); setScope(next); }} />}
          </View>
        </View>
      )}
      {metricSections.map(category => (
        <View key={category.key} style={styles.panel} testID={`pro-inspection-category-${category.key}`}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.heading}>{careerMetricTitle(category.key, tr)}</Text>
          </View>
          <View style={styles.body}>
            <View style={styles.units}>
              {category.availableUnits.map(option => {
                const active = option.key === category.unit;
                const disabled = !competition && !option.available;
                return (
                  <Pressable key={option.key} testID={`pro-inspection-unit-${category.key}-${option.key}`}
                    accessibilityRole="button" accessibilityState={{ selected: active, disabled }} disabled={disabled}
                    onPress={() => setUnitsByCategory(previous => ({ ...previous, [category.key]: option.key }))}
                    style={[styles.unit, active && styles.selected, disabled && styles.disabled]}>
                    <Text style={[styles.unitLabel, active && styles.selectedLabel]}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            {competition ? (
              <ReportPercentileTiles workspace competition={competition} groupKey={category.key} metricLabels={category.metrics}
                role={role} onRoleChange={setRole} unit={category.unit} minimumMinutes={percentileData?.minimumMinutes} />
            ) : <ProMetricChart points={category.points} lowerIsBetter={category.key === 'errors_discipline'} />}
          </View>
        </View>
      ))}
      {!metricSections.length && (
        <Text style={styles.note}>{tr ? 'Bu kapsamda gösterilebilecek performans verisi yok.' : 'No performance data is available for this scope.'}</Text>
      )}
    </View>
  );
}

const getStyles = createThemedStyles(({ CARD, JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT }) => ({
  JADE,
  styles: StyleSheet.create({
    page: { gap: 12 },
    panel: { backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
    header: { minHeight: 46, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: RAIL, borderBottomWidth: 1, borderColor: LINE },
    heading: { color: TEXT, fontSize: 15, fontWeight: '600' },
    body: { padding: 12, gap: 10 },
    cardBody: { padding: 12 },
    status: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
    note: { color: MUTED, fontSize: 13, lineHeight: 18 },
    retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
    retryText: { color: JADE, fontSize: 13, fontWeight: '600' },
    units: { flexDirection: 'row', gap: 4, padding: 3, backgroundColor: CARD, borderWidth: 1, borderColor: LINE },
    unit: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, paddingVertical: 5 },
    unitLabel: { color: MUTED, fontSize: 12, fontWeight: '600', textAlign: 'center' },
    selected: { backgroundColor: SELECTED },
    selectedLabel: { color: JADE },
    disabled: { opacity: 0.48 },
  }),
}));
