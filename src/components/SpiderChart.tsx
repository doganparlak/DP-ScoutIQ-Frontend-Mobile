import { formatReportNumber, formatReportPercent } from '@/utils/reportFormat';
import { orderRadarPoints } from '@/utils/radarOrder';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
// src/components/SpiderChart.tsx
import ErrorsDisciplineTiles from '@/components/ErrorsDisciplineTiles';
import SpiderBarsFallback from '@/components/SpiderBarsFallback';
import {
BrickWall,
DraftingCompass,
LogIn,
ShieldAlert,
ShieldCheck,
Star,
} from 'lucide-react-native';
import * as React from 'react';
import { StyleSheet,Text,useWindowDimensions,View } from 'react-native';
import {
VictoryArea,
VictoryChart,
VictoryGroup,
VictoryLabel,
VictoryPolarAxis,
VictoryScatter,
} from 'victory-native';

import { useReportTranslation } from '@/hooks/useReportTranslation';

export type SpiderPoint = {
  label: string;        // canonical label from spiderRanges
  value: number | string;
  min: number;
  max: number;
};
export const MIN_RADAR_METRICS = 4;

type Props = {
  title: string;
  chartSize?: number;
  hideTitle?: boolean;
  workspace?: boolean;
  orderByStrength?: boolean;
  points: SpiderPoint[];
  Icon?: React.ComponentType<{ size?: number; color?: string }>;
};

type Cleaned = { x: number; y: number; value: number; label: string };

function spreadByStride<T>(arr: T[]): T[] {
  const n = arr.length;
  if (n <= 1) return arr.slice();
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

  let step = Math.floor(n / 2);
  while (step > 1 && gcd(step, n) !== 1) step--;
  if (step < 1) step = 1;

  const out: T[] = [];
  const used = new Array(n).fill(false);
  let i = 0;

  for (let count = 0; count < n; count++) {
    out.push(arr[i]);
    used[i] = true;
    let next = (i + step) % n;
    if (used[next]) {
      next = used.indexOf(false);
      if (next === -1) break;
    }
    i = next;
  }
  return out;
}

function formatValue(value: number, label: string, tr: boolean, compact = false) {
  if (label.includes('(%)')) return formatReportPercent(value, tr, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (compact) return formatReportNumber(value, tr);
  const digits = Math.abs(value) >= 100 ? 0 : 2;
  return formatReportNumber(value, tr, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}


// 1) Normalize numerically; keep original value and canonical label.
//    (We will translate labels later for display.)
function normalize(points: SpiderPoint[]): Cleaned[] {
  const seen = new Set<string>();
  const prelim = (points || [])
    .map((p) => {
      if (!p || !p.label || seen.has(p.label)) return null;
      seen.add(p.label);

      const min = Number(p.min);
      const max = Number(p.max);
      const vNum =
        typeof p.value === 'number'
          ? p.value
          : Number(String(p.value ?? '').replace('%', '').trim());

      if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return null;
      if (!Number.isFinite(vNum)) return null;

      const y = Math.max(0, Math.min(1, (vNum - min) / (max - min)));
      return { y, value: vNum, label: p.label };
    })
    .filter(Boolean) as Array<{ y: number; value: number; label: string }>;

  return prelim.map((p, i) => ({ x: i + 1, ...p }));
}

// Add a simple normalized type for the list
type NormalizedPoint = {
  label: string;
  value: number;
  y: number;      // 0–1
  min: number;
  max: number;
};

const AVATAR = 34;

export default function SpiderChart({ title, points, Icon, chartSize, hideTitle = false, workspace = false, orderByStrength = false,
 }: Props) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, MUTED, TEXT, JADE, themeColor} = themed;
  const ACCENT = workspace ? JADE : themed.ACCENT;

  const { t, language } = useReportTranslation();
  const { width: windowWidth } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = React.useState(0);
  const tTitle = (title || '').toLowerCase();

  // --- EARLY RETURN: Errors & Discipline uses tiles ---
  if (tTitle.includes('error') || tTitle.includes('discipline')) {
    return (
      <ErrorsDisciplineTiles
        title={title}
        hideTitle={hideTitle}
        workspace={workspace}
        points={points}
        Icon={Icon ?? ShieldAlert}
        thresholds={{ good: 0.25, warn: 0.55 }} // optional
      />
    );
  }

  const isInPossession =
    tTitle.includes('in possession') || tTitle.includes('in-possession');

  // Auto-pick icon if not provided
  let AutoIcon = Icon;

  if (!AutoIcon) {
    if (tTitle.includes('goalkeeper') || tTitle.includes('gk')) AutoIcon = ShieldCheck;
    else if (tTitle.includes('shoot') || tTitle.includes('finish')) AutoIcon = LogIn;
    else if (tTitle.includes('pass') || tTitle.includes('delivery')) AutoIcon = DraftingCompass;
    else if (tTitle.includes('contribution') || tTitle.includes('impact')) AutoIcon = Star;
    else if (tTitle.includes('error') || tTitle.includes('discipline')) AutoIcon = ShieldAlert;
    else if (tTitle.includes('defend') || tTitle.includes('out of possession') || tTitle.includes('out-of-possession'))
      AutoIcon = BrickWall;
  }

  // ---- Radar normalization (only used if we have 3+ metrics) ----
  let cleaned = normalize(points);

  if (orderByStrength) {
    cleaned = orderRadarPoints(cleaned, point => point.y).map((point, index) => ({ ...point, x: index + 1 }));
  } else if (isInPossession && cleaned.length > 1) {
    const spread = spreadByStride(cleaned);
    cleaned = spread.map((p, i) => ({ ...p, x: i + 1 }));
  }

  // Sparse categories use framed metric tiles instead of a radar.
  if (cleaned.length < MIN_RADAR_METRICS) {
      return (
        <SpiderBarsFallback
          hideTitle={hideTitle}
          workspace={workspace}
          title={title}
          points={points}
          Icon={AutoIcon}
        />
    );
  }

  // ---- Radar path (3+ metrics) ----

  function labelToLines(label: string): string[] {
    const parts = (label ?? '').trim().split(/\s+/).filter(Boolean);

    if (parts.length <= 1) return parts;                 // 1 word
    if (parts.length === 2) return [parts[0], parts[1]]; // 2 words → each on its own line
    if (parts.length === 3) return [parts[0], parts[1], parts[2]]; // 3 words → each on its own line

    // 4+ words → first line = first word, second line = second word, third line = rest
    return [parts[0], parts[1], parts.slice(2).join(' ')];
  }

  // Build display lines with translations
  const withDisplay = cleaned.map((p) => {
    const labelTr = t(`metric.${p.label}`, { defaultValue: p.label }) as string;
    const labelLines = labelToLines(labelTr);
    const lines = [...labelLines, formatValue(p.value, p.label, language.startsWith("tr"))];
    return { ...p, show: lines.join('\n'), lineCount: lines.length };
  });

  const fourLine = withDisplay
  .filter((p) => p.lineCount === 4)
  .sort((a, b) => a.x - b.x);

  const threeLine = withDisplay
    .filter((p) => p.lineCount === 3)
    .sort((a, b) => a.x - b.x);
  const twoLine = withDisplay
    .filter((p) => p.lineCount === 2)
    .sort((a, b) => a.x - b.x);

  const spokes = withDisplay.map((_, i) => String(i + 1));
  const toSpoke = (x: number) => String(x);
  const responsiveChartSize = chartSize ?? (measuredWidth > 0 ? measuredWidth : Math.max(220, windowWidth - 72));
  const chartInset = Math.max(38, Math.min(54, responsiveChartSize * 0.145));
  const chartPadding = { top: chartInset, bottom: chartInset, left: chartInset, right: chartInset };

  return (
    <View
      style={[styles.card, workspace && styles.workspaceCard]}
      onLayout={({ nativeEvent }) => {
        const nextWidth = Math.floor(nativeEvent.layout.width - 24);
        if (nextWidth > 0 && nextWidth !== measuredWidth) setMeasuredWidth(nextWidth);
      }}
    >
      {/* header bubble with icon + title */}
      {!hideTitle && <View style={styles.headerRow}>
        <View style={!workspace && styles.titleFrame}>
          {!workspace && AutoIcon ? <AutoIcon size={18} color={themeColor("white", 'onAccent')} /> : null}
          <Text accessibilityRole="header" style={workspace ? styles.workspaceTitle : styles.title}>{title}</Text>
        </View>
      </View>}

      <View style={styles.chartWrap}>
        <VictoryChart
          polar
          width={responsiveChartSize}
          height={responsiveChartSize}
          padding={chartPadding}
          categories={{ x: spokes }}
          domain={{ y: [0, 1] }}
          startAngle={90}
          endAngle={450}
        >
        <VictoryPolarAxis
          dependentAxis
          tickFormat={() => ''}
          style={{
            axis: { stroke: 'transparent' },
            grid: { stroke: MUTED, opacity: 0.3 },
            tickLabels: { fill: MUTED, fontSize: 10 },
          }}
        />

        {/* base spokes */}
        <VictoryPolarAxis
          tickValues={spokes}
          tickFormat={() => ''}
          style={{
            axis: { stroke: MUTED, opacity: 0.25 },
            grid: { stroke: MUTED, opacity: 0.25 },
          }}
        />

        {/* 4-line labels */}
        <VictoryPolarAxis
          tickValues={fourLine.map((p) => toSpoke(p.x))}
          tickFormat={(_, i) => fourLine[i]?.show ?? ''}
          tickLabelComponent={
            <VictoryLabel
              angle={0}
              textAnchor="middle"
              verticalAnchor="middle"
              dy={4}
              style={[
                { fill: MUTED, fontSize: 12, fontWeight: '600' }, // label line 1
                { fill: MUTED, fontSize: 12, fontWeight: '600' }, // label line 2
                { fill: MUTED, fontSize: 12, fontWeight: '600' }, // label line 3 (rest)
                { fill: TEXT,  fontSize: 13, fontWeight: '700' }, // value line
              ]}
            />
          }
          style={{ axis: { stroke: 'transparent' }, grid: { stroke: 'transparent' } }}
        />

        {/* 3-line labels */}
        <VictoryPolarAxis
          tickValues={threeLine.map((p) => toSpoke(p.x))}
          tickFormat={(_, i) => threeLine[i]?.show ?? ''}
          tickLabelComponent={
            <VictoryLabel
              angle={0}
              textAnchor="middle"
              verticalAnchor="middle"
              dy={4}
              style={[
                { fill: MUTED, fontSize: 12, fontWeight: '600' },
                { fill: MUTED, fontSize: 12, fontWeight: '600' },
                { fill: TEXT, fontSize: 13, fontWeight: '700' },
              ]}
            />
          }
          style={{ axis: { stroke: 'transparent' }, grid: { stroke: 'transparent' } }}
        />

        {/* 2-line labels */}
        <VictoryPolarAxis
          tickValues={twoLine.map((p) => toSpoke(p.x))}
          tickFormat={(_, i) => twoLine[i]?.show ?? ''}
          tickLabelComponent={
            <VictoryLabel
              angle={0}
              textAnchor="middle"
              verticalAnchor="middle"
              dy={4}
              style={[
                { fill: MUTED, fontSize: 12, fontWeight: '600' },
                { fill: TEXT, fontSize: 13, fontWeight: '700' },
              ]}
            />
          }
          style={{ axis: { stroke: 'transparent' }, grid: { stroke: 'transparent' } }}
        />

        <VictoryGroup>
          <VictoryArea
            data={withDisplay.map((p) => ({ x: toSpoke(p.x), y: p.y }))}
            style={{
              data: {
                fill: ACCENT,
                fillOpacity: 0.25,
                stroke: ACCENT,
                strokeWidth: 2,
              },
            }}
          />
        </VictoryGroup>
        <VictoryScatter
          data={withDisplay.map((p) => ({ x: toSpoke(p.x), y: p.y }))}
          size={3}
          style={{ data: { fill: themeColor('#A7F3D0'), stroke: themeColor('#143d2b'), strokeWidth: 1.5 } }}
        />
        </VictoryChart>
      </View>
    </View>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {ACCENT, JADE, TEXT, CARD, MUTED, themeColor} = colors;

  const styles = StyleSheet.create({
  workspaceCard: { borderRadius: 0 },
  workspaceTitle: { color: TEXT, fontSize: 15, fontWeight: '600' },
  card: { width: '100%', backgroundColor: CARD, borderRadius: 16, padding: 12, gap: 8 },
  chartWrap: { width: '100%', alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: themeColor(TEXT, 'onAccent'), fontWeight: '700', fontSize: 16 },
  titleBubble: {
    backgroundColor: ACCENT,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  titleFrame: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ACCENT,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    gap: 8,
  },
});
  return {ACCENT, JADE, TEXT, CARD, MUTED, styles, themeColor};
});
