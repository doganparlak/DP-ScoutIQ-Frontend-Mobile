import { formatReportNumber, formatReportPercent } from '@/utils/reportFormat';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
// src/components/ErrorsDisciplineTiles.tsx
import { ShieldAlert } from 'lucide-react-native';
import * as React from 'react';
import { useReportTranslation } from '@/hooks/useReportTranslation';
import { Pressable,Text,View } from 'react-native';

import type { SpiderPoint } from './SpiderChart';

type Props = {
  hideTitle?: boolean;
  workspace?: boolean;
  expandable?: boolean;
  accent?: string;
  framed?: boolean;
  title?: string; // e.g. "Errors & Discipline"
  points: SpiderPoint[]; // label/value/min/max
  Icon?: React.ComponentType<{ size?: number; color?: string }>;
  thresholds?: { good: number; warn: number }; // risk thresholds in [0..1]

  // Collapsing behavior
  collapsedCount?: number; // default 2
  defaultCollapsed?: boolean; // default true
};

type Tile = {
  label: string;
  value: number;
  risk: number; // 0..1 (higher = worse)
};

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

function formatValue(value: number, label: string, tr: boolean, compact = false) {
  if (label.includes('(%)')) return formatReportPercent(value, tr, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (compact) return formatReportNumber(value, tr);
  const digits = Math.abs(value) >= 100 ? 0 : 2;
  return formatReportNumber(value, tr, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/**
 * Errors & Discipline "Risk Tiles"
 * - risk = normalized value in [0..1] based on (value-min)/(max-min)
 * - higher risk = worse
 * - collapsed by default (shows first N rows)
 */
export default function ErrorsDisciplineTiles({
  title = 'Errors & Discipline',
  hideTitle = false,
  workspace = false,
  expandable = true,
  accent,
  framed = false,
  points,
  Icon,
  thresholds = { good: 0.33, warn: 0.66 },
  collapsedCount = 3,
  defaultCollapsed = true,
}: Props) {
  const themed = useThemedStyles(getModuleTheme);
  const {ACCENT, DANGER, CARD, TEXT, MUTED, LINE, workspaceRisk, themeColor} = themed;
  accent ??= ACCENT;

  const { t, language } = useReportTranslation();
  const AutoIcon = Icon ?? ShieldAlert;

  const [collapsed, setCollapsed] = React.useState(defaultCollapsed);

  const tiles: Tile[] = React.useMemo(() => {
    const seen = new Set<string>();

    return (points || [])
      .map((p) => {
        if (!p?.label || seen.has(p.label)) return null;
        seen.add(p.label);

        const min = Number(p.min);
        const max = Number(p.max);

        const vNum =
          typeof p.value === 'number'
            ? p.value
            : Number(String(p.value ?? '').replace('%', '').trim());

        if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return null;
        if (!Number.isFinite(vNum)) return null;

        const risk = clamp01((vNum - min) / (max - min));
        return { label: p.label, value: vNum, risk };
      })
      .filter(Boolean) as Tile[];
  }, [points]);

  if (tiles.length === 0) return null;

  const { good, warn } = thresholds;

  const severityFor = (risk: number): 'good' | 'warn' | 'bad' => {
    if (risk < good) return 'good';
    if (risk < warn) return 'warn';
    return 'bad';
  };

  const colorFor = (sev: 'good' | 'warn' | 'bad') => {
    if (workspace) return workspaceRisk[sev];
    if (sev === 'good') return ACCENT;
    if (sev === 'warn') return themeColor('#F59E0B'); // amber-500
    return DANGER;
  };

  const labelFor = (sev: 'good' | 'warn' | 'bad') => {
    if (sev === 'good') return t('riskGood', { defaultValue: 'Good' });
    if (sev === 'warn') return t('riskWatch', { defaultValue: 'Watch' });
    return t('riskBad', { defaultValue: 'Problem' });
  };

  const canToggle = expandable && tiles.length > collapsedCount;
  const shown = collapsed && canToggle ? tiles.slice(0, collapsedCount) : tiles;

  return (
    <View style={{ backgroundColor: CARD, borderRadius: workspace ? 0 : 16, padding: 12, gap: 10 }}>
      {/* Header pill */}
      {!hideTitle && <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          alignSelf: 'flex-start',
          backgroundColor: workspace ? undefined : accent,
          borderRadius: workspace ? 0 : 999,
          paddingHorizontal: workspace ? 0 : 14,
          paddingVertical: workspace ? 0 : 6,
          gap: 8,
        }}
      >
        {!workspace && <AutoIcon size={18} color={themeColor("white", 'text')} />}
        <Text accessibilityRole="header" style={{ color: TEXT, fontWeight: '700', fontSize: 16 }}>{title}</Text>
      </View>}

      {shown.map((m) => {
        const sev = severityFor(m.risk);
        const sevColor = colorFor(sev);
        const sevText = labelFor(sev);
        const labelTr = String(t(`metric.${m.label}`, { defaultValue: m.label }));

        return (
          <View key={m.label} style={[workspace ? { borderWidth: 1, borderColor: LINE, padding: 10 } : { marginTop: 6 }, framed && {padding:14, borderWidth:1, borderColor:`${accent}55`, borderRadius:16, backgroundColor:`${accent}08`}]}>
            {/* Top row: label + severity + value */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: MUTED, fontSize: 13, fontWeight: '600' }}>
                  {labelTr}
                </Text>

                {!workspace && <Text style={{ color: sevColor, fontSize: 12, marginTop: 2, fontWeight: '700' }}>
                  {sevText}
                </Text>}
              </View>

              <Text style={{ color: TEXT, fontSize: 14, fontWeight: '800' }}>
                {formatValue(m.value, m.label, language.startsWith('tr'), workspace)}
              </Text>
            </View>

            {/* Risk bar (fills as it gets WORSE) */}
            <View
              accessible={workspace}
              accessibilityRole={workspace ? 'progressbar' : undefined}
              accessibilityLabel={workspace ? `${labelTr}, ${sevText}` : undefined}
              accessibilityValue={workspace ? { min: 0, max: 100, now: Math.round(m.risk * 100) } : undefined}
              style={{
                marginTop: 8,
                height: workspace ? 4 : 7,
                borderRadius: workspace ? 0 : 999,
                backgroundColor: workspace ? workspaceRisk.track : themeColor('#272a2a', 'surface'),
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  width: `${m.risk * 100}%`,
                  height: '100%',
                  backgroundColor: sevColor,
                }}
              />
            </View>

            {/* Hint line */}
            {!workspace && <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
              <Text style={{ color: MUTED, fontSize: 11 }}>
                {t('riskBetter', { defaultValue: 'Better' })}
              </Text>
              <Text style={{ color: MUTED, fontSize: 11 }}>
                {t('riskWorse', { defaultValue: 'Worse' })}
              </Text>
            </View>}
          </View>
        );
      })}

      {/* Show more / Show less */}
      {canToggle ? (
        <Pressable
          onPress={() => setCollapsed((c) => !c)}
          accessibilityRole="button"
          style={{
            marginTop: 8,
            alignSelf: 'flex-start',
            paddingVertical: 6,
            paddingHorizontal: 10,
            borderRadius: workspace ? 0 : 10,
          }}
        >
          <Text style={{ color: MUTED, fontWeight: '800' }}>
            {collapsed
              ? t('showMore', {
                  defaultValue: `Show ${tiles.length - collapsedCount} more`,
                })
              : t('showLess', { defaultValue: 'Show less' })}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const { ACCENT, JADE, TEXT, CARD, MUTED, DANGER, LINE, mode, themeColor } = colors;
  // Enterprise Career History chart colors in each theme.
  const workspaceRisk = mode === 'light'
    ? { good: JADE, warn: '#9C6404', bad: '#B45151', track: '#D3DFD9' }
    : { good: JADE, warn: '#F59E0B', bad: '#F87171', track: '#303D3A' };
  return { ACCENT, TEXT, CARD, MUTED, DANGER, LINE, workspaceRisk, themeColor };
});
