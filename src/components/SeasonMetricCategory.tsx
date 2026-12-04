import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import SpiderChart, { MIN_RADAR_METRICS } from './SpiderChart';
import ErrorsDisciplineTiles from './ErrorsDisciplineTiles';
import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import { playerPoints, type MetricUnit } from '@/utils/comparisonGroups';
import { careerMetricTitle, convertSeasonMetric, type seasonMetricGroups } from '@/utils/seasonData';
import type { PlayerData } from '@/types';
import type { SeasonAggregate } from '@/services/seasonData';

type Props = {
  group: ReturnType<typeof seasonMetricGroups>[number];
  aggregate: SeasonAggregate;
  player: PlayerData;
  unit: MetricUnit;
};
export default function SeasonMetricCategory({ group, aggregate, player, unit }: Props) {
  const { t, i18n } = useTranslation();
  const tr = i18n.language.startsWith('tr');
  const locale = tr ? 'tr-TR' : 'en-GB';
  const { styles, ACCENT, MUTED } = useThemedStyles(getModuleTheme);
  const [plot, setPlot] = React.useState(false);
  const [width, setWidth] = React.useState(0);
  // Use the same value conversion and fixed ranges as the comparison slots.
  const points = playerPoints(player, group.rows.map(row => row.metric), unit);
  const pointValues = new Map(points.map(point => [point.label, point.value]));
  const title = careerMetricTitle(group.key, tr);
  const canPlot = points.length >= (group.lower ? 1 : MIN_RADAR_METRICS);
  const showPlot = plot && canPlot;
  const plotLabel = group.lower
    ? (tr ? (showPlot ? 'Grafiği gizle' : 'Grafiği göster') : (showPlot ? 'Hide chart' : 'Show chart'))
    : (tr ? (showPlot ? 'Radarı gizle' : 'Radarı göster') : (showPlot ? 'Hide radar' : 'Show radar'));
  return <View style={styles.frame} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    <View style={styles.heading}>
      <Text style={styles.title}>{title}</Text>
      {canPlot && <Pressable
        testID={`season-metric-${group.key}-chart`}
        accessibilityRole="button"
        accessibilityState={{ expanded: showPlot }}
        onPress={() => setPlot(open => !open)}
        style={[styles.chartToggle, showPlot && styles.selected]}
      >
        <Text style={[styles.switchText, { color: showPlot ? ACCENT : MUTED }]}>
          {plotLabel}
        </Text>
      </Pressable>}
    </View>
    {showPlot ? (
      <View style={styles.chart} testID={`season-metric-${group.key}-plot`}>
        {group.lower
          ? <ErrorsDisciplineTiles workspace hideTitle expandable={false} points={points} />
          : width > 0 && <SpiderChart workspace orderByStrength hideTitle title={title} points={points} chartSize={Math.max(0, width - 24)} />}
      </View>
    ) : (
      <View testID={`season-metric-${group.key}-values`}>
        {group.rows.map(({ metric, value }) => {
          const displayed = pointValues.get(metric) ?? convertSeasonMetric(metric, value, aggregate, unit);
          const formatted = metric.includes('(%)')
            ? displayed.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%'
            : displayed.toLocaleString(locale, { maximumFractionDigits: 2 });
          return (
            <View key={metric} style={styles.row}>
              <Text style={styles.valueLabel}>{String(t(`metric.${metric}`, metric))}</Text>
              <Text style={styles.value}>{formatted}</Text>
            </View>
          );
        })}
      </View>
    )}
  </View>;
}
const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const { JADE: ACCENT, TEXT, TABLE_HEADER, LINE, MUTED, PANEL } = colors;
  const styles = StyleSheet.create({
    frame:{borderWidth:1,borderColor:LINE,borderRadius:0,overflow:'hidden'},
    heading:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:10,padding:12,backgroundColor:TABLE_HEADER},
    title:{flex:1,minWidth:100,color:TEXT,fontSize:14,fontWeight:'600'},
    selected: { backgroundColor: colors.SELECTED },
    chartToggle:{alignItems:'center',justifyContent:'center',minHeight:44,paddingHorizontal:10,borderWidth:1,borderColor:LINE,backgroundColor:PANEL},
    switchText:{fontSize:12,fontWeight:'600'},
    chart:{padding:10,borderTopWidth:1,borderColor:LINE,alignItems:'stretch'},
    row:{flexDirection:'row',alignItems:'center',gap:12,padding:12,borderTopWidth:1,borderColor:LINE},
    valueLabel:{flex:1,color:MUTED,fontSize:13},
    value:{color:TEXT,fontSize:13,fontWeight:'600',fontVariant:['tabular-nums']},
  });
  return { styles, ACCENT, MUTED };
});
