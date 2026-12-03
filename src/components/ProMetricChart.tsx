import { orderRadarPoints } from '@/utils/radarOrder';
import { createThemedStyles, useThemedStyles } from '@/theme';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable,StyleSheet,Text,View,useWindowDimensions } from 'react-native';
import Svg,{ Circle,Line,Polygon,Text as SvgText,TSpan } from 'react-native-svg';

import type { EnterpriseSpiderPoint } from '@/utils/proSpiderRanges';

type Props = {points: EnterpriseSpiderPoint[]; lowerIsBetter?: boolean};
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const normalizedValue = (point: EnterpriseSpiderPoint) => clamp((point.value - point.min) / (point.max - point.min));

function format(value: number, label: string, locale: string) {
  const precision = Math.abs(value) < 0.01
    ? { maximumSignificantDigits: 2 }
    : { maximumFractionDigits: Math.abs(value) >= 100 ? 0 : 2 };
  return value.toLocaleString(locale, precision) + (/%|percentage/i.test(label) ? '%' : '');
}
function wrap(text: string, limit = 16) {
  const lines: string[] = []; let current = '';
  for (const word of text.split(/\s+/).flatMap(word => word.match(new RegExp(`.{1,${limit}}`, 'g')) || [])) {
    if (current && ((current + ' ' + word).length > limit || current.split(' ').length >= 2)) {lines.push(current); current = word;} else current = current ? current + ' ' + word : word;
  }
  if (current) lines.push(current);
  return lines;
}
export default function ProMetricChart({points, lowerIsBetter = false}: Props) {
  const themed = useThemedStyles(getModuleTheme);
  const { JADE, styles, MUTED, LINE, SELECTED, TEXT } = themed;

  const {t, i18n} = useTranslation(), tr = i18n.language.startsWith('tr'), {width, fontScale} = useWindowDimensions();
  const locale = tr ? 'tr-TR' : 'en-GB';
  const [mode, setMode] = React.useState<'radar' | 'bars'>('radar'), [measured, setMeasured] = React.useState(0);
  const viewport = measured || Math.max(220, width - 64);
  const data = points.filter(point => Number.isFinite(point.value) && point.value !== 0 && Number.isFinite(point.max) && point.max > point.min);
  const canRadar = !lowerIsBetter && data.length >= 4, bars = mode === 'bars' || !canRadar;
  const radarPoints = bars ? [] : orderRadarPoints(data.map(point => ({ ...point, strength: normalizedValue(point) })), point => point.strength);
  const size = viewport, chartHeight = size;
  const labelFont = (radarPoints.length > 14 ? 14 : 16) * Math.min(1.2, Math.max(1, fontScale));
  const labelLineHeight = labelFont + 3;
  const labels = radarPoints.map(point => wrap(String(t(`metric.${point.label}`, {defaultValue: point.label})), 13));
  const center = 260, centerY = 260, radius = 155;
  const position = (index: number, distance: number) => {const angle = -Math.PI / 2 + index * Math.PI * 2 / radarPoints.length; return {x: center + Math.cos(angle) * distance, y: centerY + Math.sin(angle) * distance};};
  if (!data.length) return null;

  return <View onLayout={event => setMeasured(event.nativeEvent.layout.width)} style={styles.chart}>
    {canRadar && (
      <View style={styles.toggleRow}>
        {([{ key: 'radar', label: 'Radar' }, { key: 'bars', label: tr ? 'Yatay grafik' : 'Horizontal bars' }] as const).map(({ key, label }) => {
          const selected = key === mode;
          return <Pressable key={key} testID={`pro-inspection-chart-${key}`} accessibilityRole="button"
            accessibilityState={{ selected }} onPress={() => setMode(key)} style={[styles.toggle, selected && styles.selected]}>
            <Text style={[styles.toggleLabel, selected && styles.selectedLabel]}>{label}</Text>
          </Pressable>;
        })}
      </View>
    )}
    {lowerIsBetter && <Text style={styles.note}>{tr ? 'Bu metriklerde düşük değer daha olumludur.' : 'Lower values are more favorable for these metrics.'}</Text>}
    {bars ? (
      <View style={styles.bars}>
        {data.map(point => (
          <View key={point.label} style={styles.barRow} testID="pro-inspection-metric-row">
            <View style={styles.metricHeading}>
              <Text style={styles.metric}>{String(t(`metric.${point.label}`, { defaultValue: point.label }))}</Text>
              <Text style={styles.value}>{format(point.value, point.label, locale)}</Text>
            </View>
            <View style={styles.track}>
              <View style={{ width: `${normalizedValue(point) * 100}%`, height: '100%', backgroundColor: JADE }} />
            </View>
          </View>
        ))}
      </View>
    ) : (
      <Svg width={size} height={chartHeight} viewBox="0 0 520 520"
        accessibilityLabel={tr ? 'Oyuncu metriklerinin radar grafiği' : 'Radar chart of player metrics'}>
        {[0.25, 0.5, 0.75, 1].map(level => (
          <Polygon key={level} points={radarPoints.map((_, index) => {
            const { x, y } = position(index, radius * level);
            return `${x},${y}`;
          }).join(' ')} stroke={LINE} strokeWidth={1} fill="transparent" />
        ))}
        {radarPoints.map((point, index) => {
          const end = position(index, radius);
          return <Line key={point.label} x1={center} y1={centerY} x2={end.x} y2={end.y} stroke={LINE} />;
        })}
        <Polygon points={radarPoints.map((point, index) => {
          const { x, y } = position(index, radius * point.strength);
          return `${x},${y}`;
        }).join(' ')} fill={SELECTED} fillOpacity={0.7} stroke={JADE} strokeWidth={2.5} />
        {radarPoints.map((point, index) => {
          const pos = position(index, 205);
          const lines = labels[index];
          const halfWidth = Math.max(...lines.map(line => line.length)) * labelFont * 0.29;
          const x = Math.max(halfWidth + 6, Math.min(514 - halfWidth, pos.x));
          return (
            <SvgText key={point.label} x={x} y={pos.y - (lines.length - 1) * labelLineHeight / 2}
              textAnchor="middle" fontSize={labelFont} fill={MUTED} fontWeight="600">
              {lines.map((line, lineIndex) => (
                <TSpan key={lineIndex} x={x} dy={lineIndex ? labelLineHeight : 0}>{line}</TSpan>
              ))}
            </SvgText>
          );
        })}
        {radarPoints.map((point, index) => {
          const { x, y } = position(index, radius * point.strength);
          return <Circle key={point.label} cx={x} cy={y} r={3} fill={JADE} stroke={TEXT} strokeWidth={1.5}
            accessibilityLabel={`${String(t(`metric.${point.label}`, { defaultValue: point.label }))}: ${format(point.value, point.label, locale)}`} />;
        })}
      </Svg>
    )}
  </View>;
}


const getModuleTheme = createThemedStyles(({ CARD, JADE, LINE, MUTED, SELECTED, TEXT }) => ({
  JADE, LINE, MUTED, SELECTED, TEXT,
  styles: StyleSheet.create({
    chart: { gap: 10 },
    toggleRow: { flexDirection: 'row', gap: 4, padding: 3, backgroundColor: CARD, borderWidth: 1, borderColor: LINE },
    toggle: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
    toggleLabel: { color: MUTED, fontSize: 12, fontWeight: '600' },
    selected: { backgroundColor: SELECTED },
    selectedLabel: { color: JADE },
    note: { color: MUTED, fontSize: 12, lineHeight: 17 },
    bars: { gap: 10 },
    barRow: { backgroundColor: CARD, borderWidth: 1, borderColor: LINE, padding: 10, gap: 7 },
    metricHeading: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    metric: { flex: 1, color: TEXT, fontSize: 13, lineHeight: 18 },
    value: { color: TEXT, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
    track: { height: 4, backgroundColor: LINE, overflow: 'hidden' },
  }),
}));
