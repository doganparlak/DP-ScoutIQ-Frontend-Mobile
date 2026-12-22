import { portraitUrl } from '@/utils/sportmonksImages';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PlusProUpsellScreen } from '@/ads/PlusProUpsellScreen';
import { acquireAdPresentation, releaseAdPresentation } from '@/ads/presentation';
import { preloadRewarded, showRewardedSafely } from '@/ads/rewarded';
import { formatNarrativeNumbers } from '@/utils/narrativeNumbers';
import { reportScopeMatches } from '@/services/reportAccess';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { toSpiderPoints as comparisonPoints,type EnterpriseMetricUnit } from '@/utils/comparisonRanges';
import { useNavigation } from '@react-navigation/native';
import type { TFunction } from 'i18next';
import { BrickWall,ChevronLeft,ChevronRight,DraftingCompass,LockKeyhole,LogIn,Play,ShieldAlert,ShieldCheck,Star,X } from 'lucide-react-native';
import React,{ useCallback,useEffect,useMemo,useRef,useState } from 'react';
import { ReportLanguageContext, useReportTranslation } from '@/hooks/useReportTranslation';
import { formatReportNumber, formatReportPercent, reportLanguage } from '@/utils/reportFormat';
import {
FlatList,
Image,
LayoutChangeEvent,
Modal,
NativeScrollEvent,
NativeSyntheticEvent,
Pressable,
ScrollView,
StyleSheet,
Text,
View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlayerPitchMap } from './PlayerPitchMap';
import {
CONTRIBUTION_IMPACT_METRICS,
DEFENDING_METRICS,
ERRORS_DISCIPLINE_METRICS,
GK_METRICS,
PASSING_METRICS,
SHOOTING_METRICS,
toSpiderPoints,
} from '../components/spiderRanges';

import ErrorsDisciplineTiles from '../components/ErrorsDisciplineTiles';
import PlayerCard from '../components/PlayerCard';
import SpiderChart,{ type SpiderPoint } from '../components/SpiderChart';
import { rolePickerCode,type Plan,type ScoutingNarrativeSection,type ScoutingReportResponse } from '../services/api';
import type { PlayerData } from '../types';
import ActionSpinner from './ActionSpinner';
import ReportPhaseDistributions from './ReportPhaseDistributions';
import ReportPercentileTiles, {ReportPercentileScopeSwitch} from './ReportPercentileTiles';
import {REPORT_PERCENTILE_METRICS, reportPercentileCompetitions, reportPercentileCompetition, reportPercentileLimit, type DomesticPercentiles} from '@/utils/reportPercentiles';


type Props = {
  visible: boolean;
  onClose: () => void;
  hidePlayerActions?: boolean;
  onBeforeFindSimilar?: () => void | Promise<void>;
  player: PlayerData;
  report: ScoutingReportResponse;
  plan?: Plan;
  reloadReport?: () => Promise<ScoutingReportResponse>;
  loadReportSection?: (section: ScoutingNarrativeSection, rewarded?: boolean) => Promise<ScoutingReportResponse>;
  onReportUpdate?: (report: ScoutingReportResponse) => void;
};

const rewardedSections = new Set<string>();
let rewardSessionToken: string | null = null;

type ParsedReport = {
  strengths: string[];
  weaknesses: string[];
  conclusion: string[];
};

type ReportIcon = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
type PageItem = { key: string; title: string; node: React.ReactNode };

type NarrativeSection = 'strengths' | 'weaknesses' | 'conclusion';
type NarrativeBullet = { title: string; body: string };

function roleShortLabel(value?: string) {
  return rolePickerCode(value);
}

function normalizePositionCounts(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.entries(value as Record<string, unknown>).reduce<Record<string, number>>((acc, [rawRole, rawCount]) => {
    const role = roleShortLabel(rawRole).toUpperCase();
    const count = Number(rawCount);
    if (role && Number.isFinite(count) && count > 0) acc[role] = (acc[role] || 0) + count;
    return acc;
  }, {});
}

function normalizePositionNames(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.map((item) => roleShortLabel(String(item)).toUpperCase()).filter(Boolean)));
}

function firstDefined<T>(...values: T[]): T | undefined {
  return values.find((value) => value !== undefined && value !== null && value !== '') as T | undefined;
}

function toNumberOrUndefined(value: unknown): number | undefined {
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

function buildReportDisplayPlayer(player: PlayerData, report: ScoutingReportResponse): PlayerData {
  const card = report.content_json?.player_card || {};
  const metaDoc = report.content_json?.metrics_docs?.[0]?.metadata || {};

  if (!card || typeof card !== 'object') return player;

  const positionCounts = normalizePositionCounts(card.position_counts || card.positionCounts || metaDoc.position_counts || player.meta?.positionCounts);
  const positionNamesSeen = normalizePositionNames(card.position_names_seen || card.positionNamesSeen || metaDoc.position_names_seen || player.meta?.positionNamesSeen);
  const positionCountTotal =
    toNumberOrUndefined(card.position_count_total || card.positionCountTotal || metaDoc.position_count_total) ||
    Object.values(positionCounts).reduce((sum, count) => sum + count, 0) ||
    player.meta?.positionCountTotal;

  const rolesFromCard = Array.isArray(card.roles) ? card.roles : undefined;
  const roles = positionNamesSeen.length ? positionNamesSeen : rolesFromCard || player.meta?.roles;

  return {
    ...player,
    name: String(firstDefined(card.name, card.player_name, card.playerName, metaDoc.player_name, player.name) || player.name),
    meta: {
      ...player.meta,
      gender: firstDefined(card.gender, metaDoc.gender, player.meta?.gender) as string | undefined,
      nationality: firstDefined(card.nationality, card.nationality_name, card.nationalityName, metaDoc.nationality_name, player.meta?.nationality) as string | undefined,
      team: firstDefined(card.team, card.team_name, card.teamName, metaDoc.team_name, player.meta?.team) as string | undefined,
      league: firstDefined(card.league, card.league_name, card.leagueName, metaDoc.league_name, player.meta?.league) as string | undefined,
      age: toNumberOrUndefined(firstDefined(card.age, metaDoc.age, player.meta?.age)),
      height: toNumberOrUndefined(firstDefined(card.height, metaDoc.height, player.meta?.height)),
      weight: toNumberOrUndefined(firstDefined(card.weight, metaDoc.weight, player.meta?.weight)),
      potential: toNumberOrUndefined(firstDefined(card.potential, player.meta?.potential)),
      form: toNumberOrUndefined(firstDefined(card.form, player.meta?.form)),
      roles,
      ...(Object.keys(positionCounts).length ? { positionCounts } : {}),
      ...(positionNamesSeen.length ? { positionNamesSeen } : {}),
      ...(positionCountTotal ? { positionCountTotal } : {}),
      primaryPositionCode: firstDefined(card.primary_position_code, card.primaryPositionCode, player.meta?.primaryPositionCode) as string | undefined,
    },
  };
}

function getReportPositionSource(player: PlayerData, report: ScoutingReportResponse) {
  const card = report.content_json?.player_card || {};
  const counts = normalizePositionCounts(card.position_counts || card.positionCounts || player.meta?.positionCounts);
  const namesSeen = normalizePositionNames(card.position_names_seen || card.positionNamesSeen || player.meta?.positionNamesSeen);
  const total =
    Object.values(counts).reduce((sum, count) => sum + count, 0) ||
    Number(card.position_count_total || card.positionCountTotal || player.meta?.positionCountTotal || 0);
  return { counts, namesSeen, total };
}

const NARRATIVE_FALLBACK_KEYS: Record<NarrativeSection, string[]> = {
  strengths: [
    'narrative_strength_primary_edge',
    'narrative_strength_system_value',
    'narrative_strength_game_impact',
    'narrative_strength_development_signal',
    'narrative_strength_decision_value',
  ],
  weaknesses: [
    'narrative_weakness_risk_scenario',
    'narrative_weakness_pressure_point',
    'narrative_weakness_trade_off',
    'narrative_weakness_coaching_cue',
    'narrative_weakness_mitigation',
  ],
  conclusion: [
    'narrative_conclusion_role_system',
    'narrative_conclusion_development_focus',
    'narrative_conclusion_usage_recommendation',
    'narrative_conclusion_in_possession',
    'narrative_conclusion_out_of_possession',
  ],
};

function narrativeTitleFallback(
  section: NarrativeSection,
  index: number,
  translate: TFunction,
): string {
  const key = NARRATIVE_FALLBACK_KEYS[section][index];
  return key ? translate(key, { defaultValue: '' }) : '';
}

function parseNarrativeBullet(
  item: string,
  section: NarrativeSection,
  index: number,
  translate: TFunction,
): NarrativeBullet {
  const match = item.match(/^([^:：\n]{2,90})[:：]\s*(.+)$/);
  if (match) {
    return { title: match[1].trim(), body: match[2].trim() };
  }

  return {
    title: narrativeTitleFallback(section, index, translate),
    body: item,
  };
}

function NarrativeBulletRow({
  item,
  index,
  section,
  translate,
}: {
  item: string;
  index: number;
  section: NarrativeSection;
  translate: TFunction;
}) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles} = themed;

  const { language } = useReportTranslation();
  const bullet = parseNarrativeBullet(item, section, index, translate);
  const body = formatNarrativeNumbers(bullet.body, language);
  const sentences = (body.match(/[\s\S]+?(?:[.!?]+(?=\s|$)|$)/g) ?? [])
    .map(sentence => sentence.trim()).filter(Boolean);
  return (
    <View style={styles.narrativeRow} testID={`player-report-narrative-${section}-${index}`}>
      {bullet.title && <View style={styles.narrativeHeader}>
        <Text accessibilityRole="header" style={styles.narrativeTitle}>{bullet.title}</Text>
      </View>}
      <View style={[styles.narrativeBody, section !== 'conclusion' && styles.assessmentBody]}>
        {sentences.length === 1 ? <Text style={styles.narrativeText}>{sentences[0]}</Text> : sentences.map((sentence, sentenceIndex) => (
          <View key={sentenceIndex} style={styles.narrativeSentence}>
            <Text style={styles.narrativeBullet} accessible={false}>•</Text>
            <Text style={[styles.narrativeText, styles.narrativeSentenceText]}>{sentence}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function stripBullet(s: string) {
  return s.replace(/^\s*[-•]\s*/, '').trim();
}

function splitBullets(block: string): string[] {
  const lines = (block || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const bulletLines = lines.filter((l) => /^[-•]\s+/.test(l));
  const src = bulletLines.length ? bulletLines : lines;

  return src.map(stripBullet).filter(Boolean);
}

function parseReportText(text: string): ParsedReport {
  const t = text || '';

  const strengthsBlock =
    (t.match(/STRENGTHS(?:\s*\(\d+\))?\s*\n([\s\S]*?)(?:\n\s*(POTENTIAL\s+WEAKNESSES|WEAKNESSES|CONCLUSION)\b)/i)?.[1] ?? '').trim();

  const weaknessesBlock =
    (t.match(/(POTENTIAL\s+WEAKNESSES\s*\/\s*CONCERNS|WEAKNESSES(?:\s*\/\s*CONCERNS)?)\s*\n([\s\S]*?)(?:\n\s*CONCLUSION\b)/i)?.[2] ?? '').trim();

  const conclusionBlock =
    (t.match(/CONCLUSION\s*\n([\s\S]*)$/i)?.[1] ?? '').trim();

  return {
    strengths: strengthsBlock ? splitBullets(strengthsBlock) : [],
    weaknesses: weaknessesBlock ? splitBullets(weaknessesBlock) : [],
    conclusion: conclusionBlock ? splitBullets(conclusionBlock) : [],
  };
}

function hasReportMetric(point: SpiderPoint) {
  return Number.isFinite(point.value) && Number(point.value) !== 0;
}

function buildSpiderGroupsFromReport(report: ScoutingReportResponse): Array<{
  titleKey: string;
  fallbackTitle: string;
  points: SpiderPoint[];
  Icon: ReportIcon;
}> {
  const cj = report?.content_json;
  const meta = cj?.metrics_docs?.[0]?.metadata;

  if (!meta || typeof meta !== 'object') return [];

  const SKIP = new Set([
    'player_name',
    'team_name',
    'nationality_name',
    'position_name',
    'player_key',
    'gender',
    'age',
    'height',
    'weight',
    'match_count',
  ]);

  const stats: Array<{ metric: string; value: number | string }> = Object.entries(meta)
    .filter(([k]) => !SKIP.has(k))
    .filter(([, v]) => typeof v === 'number' || typeof v === 'string')
    .map(([metric, value]) => ({ metric, value: value as number | string }));

  const roles: string[] =
    (cj?.player_card?.roles && Array.isArray(cj.player_card.roles))
      ? cj.player_card.roles
      : [];

  const isGK = roles.some((r) => String(r).toLowerCase().includes('goalkeeper') || String(r).toUpperCase() === 'GK');

  const groups: Array<{ titleKey: string; fallbackTitle: string; points: SpiderPoint[]; Icon: ReportIcon }> = [];

  if (isGK) {
    const pts = toSpiderPoints(stats, GK_METRICS).filter(hasReportMetric);
    if (pts.length) groups.push({ titleKey: 'goalkeeping', fallbackTitle: 'Goalkeeping', points: pts, Icon: ShieldCheck });
  }
  const contrib = toSpiderPoints(stats, CONTRIBUTION_IMPACT_METRICS).filter(hasReportMetric);
  if (contrib.length) groups.push({ titleKey: 'contribution_impact', fallbackTitle: 'Contribution & Impact', points: contrib, Icon: Star });

  const shooting = toSpiderPoints(stats, SHOOTING_METRICS).filter(hasReportMetric);
  if (shooting.length) groups.push({ titleKey: 'shooting', fallbackTitle: 'Shooting & Finishing', points: shooting, Icon: LogIn });

  const passing = toSpiderPoints(stats, PASSING_METRICS).filter(hasReportMetric);
  if (passing.length) groups.push({ titleKey: 'passing', fallbackTitle: 'Passing & Delivery', points: passing, Icon: DraftingCompass });

  const defending = toSpiderPoints(stats, DEFENDING_METRICS).filter(hasReportMetric);
  if (defending.length) groups.push({ titleKey: 'defending', fallbackTitle: 'Defending', points: defending, Icon: BrickWall });

  const errors = toSpiderPoints(stats, ERRORS_DISCIPLINE_METRICS).filter(hasReportMetric);
  if (errors.length) groups.push({ titleKey: 'errors_discipline', fallbackTitle: 'Errors & Discipline', points: errors, Icon: ShieldAlert });

  return groups;
}

function ReportIdentity({ name, imageUrl }: { name: string; imageUrl?: string }) {
  const { styles } = useThemedStyles(getModuleTheme);
  const { t } = useReportTranslation();
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => setImageFailed(false), [imageUrl]);
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  return (
    <View style={styles.reportPlayer}>
      <View style={styles.reportPortraitFrame}>
        {imageUrl && !imageFailed
          ? <Image source={{ uri: imageUrl }} resizeMode="contain" onError={() => setImageFailed(true)} style={styles.reportPortrait} />
          : <Text style={styles.reportPortraitInitials}>{initials}</Text>}
      </View>
      <View style={styles.reportIdentity}>
        <Text style={styles.reportLabel}>{t('scoutingReport', 'Scouting Report')}</Text>
        <Text accessibilityRole="header" style={styles.reportName}>{name}</Text>
      </View>
    </View>
  );
}

function ReportToggle<Value extends string>({ options, value, onChange, testIDPrefix }: {
  options: { value: Value; label: string }[];
  testIDPrefix: string;
  value: Value;
  onChange: (value: Value) => void;
}) {
  const { styles } = useThemedStyles(getModuleTheme);
  return (
    <View style={styles.metricSwitch} accessibilityRole="radiogroup">
      {options.map(option => (
        <Pressable key={option.value} testID={`${testIDPrefix}-${option.value}`} accessibilityRole="radio"
          accessibilityState={{ checked: value === option.value }} onPress={() => onChange(option.value)}
          style={({ pressed }) => [styles.metricOption, value === option.value && styles.metricActive, pressed && styles.pressed]}>
          <Text style={[styles.metricOptionLabel, value === option.value && styles.selectedLabel]}>{option.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

type SectionRewardButton = { label: string; loading: boolean; disabled: boolean; onPress: () => void; prepare: () => void };

function LockedInsightCard({ title, message, buttonLabel, onOpenPlans, reward }: {
  title: string; message: string; buttonLabel: string; onOpenPlans: () => void;
  reward?: SectionRewardButton;
}) {
  const themed = useThemedStyles(getModuleTheme);
  const {ACCENT, styles} = themed;
  useEffect(() => { reward?.prepare(); }, [reward]);

  return <View style={styles.lockedInsight}>
    <View style={styles.lockedInsightHeading}>
      <LockKeyhole size={15} color={ACCENT} /><Text style={styles.lockedInsightTitle}>{title}</Text>
    </View>
    <Text style={styles.lockedInsightText}>{message.split(/\b(PLUS|PRO)\b/gi).map((part, index) =>
      part.toUpperCase() === 'PLUS' ? <Text key={index} style={styles.lockedPlanPlus}>PLUS</Text>
        : part.toUpperCase() === 'PRO' ? <Text key={index} style={styles.lockedPlanPro}>PRO</Text>
          : part)}</Text>
    {reward && <Pressable accessibilityRole="button" accessibilityState={{busy: reward.loading, disabled: reward.disabled}}
      disabled={reward.disabled} onPress={reward.onPress}
      style={({pressed}) => [styles.lockedInsightButton, styles.rewardButton, (pressed || reward.disabled) && {opacity:.82}]}>
      {reward.loading ? <ActionSpinner size={15} color={ACCENT}/> : <Play size={16} color={ACCENT} strokeWidth={2.4}/>}
      <Text style={[styles.lockedInsightButtonText, styles.rewardButtonText]}>{reward.label}</Text>
    </Pressable>}
    <Pressable accessibilityRole="button" onPress={onOpenPlans}
      style={({pressed}) => [styles.lockedInsightButton, reward && styles.secondaryPlanButton, pressed && {opacity:.82}]}>
      <Text style={[styles.lockedInsightButtonText, reward && styles.secondaryPlanButtonText]}>{buttonLabel}</Text>
    </Pressable>
  </View>;
}

function ReportAnalysisState({failed,onRetry}:{failed:boolean;onRetry:()=>void}){
  const themed = useThemedStyles(getModuleTheme);
  const {styles, ACCENT} = themed;

 const {t}=useReportTranslation();
 return <View style={styles.analysisState}>{failed?<><Text style={styles.analysisStateText}>{t('reportFailedBody','Could not generate the report. Please try again later.')}</Text><Pressable accessibilityRole="button" onPress={onRetry} style={styles.analysisRetry}><Text style={styles.analysisRetryText}>{t('tryAgain','Try Again')}</Text></Pressable></>:<><ActionSpinner size={27} color={ACCENT}/><Text style={styles.analysisStateText}>{t('generatingReport','Generating report…')}</Text></>}</View>;
}

function ReportMetricPage({ group, report, scope, onScopeChange, role, onRoleChange, unit, onUnitChange, plan, onOpenPlans, reward, percentilesUnlocked }: {
  group: ReturnType<typeof buildSpiderGroupsFromReport>[number]; report: ScoutingReportResponse;
  scope: string; onScopeChange: (scope: string) => void; role: string; onRoleChange: (role: string) => void;
  unit: EnterpriseMetricUnit; onUnitChange: (unit: EnterpriseMetricUnit) => void;
  plan: Plan; onOpenPlans: () => void; reward?: SectionRewardButton; percentilesUnlocked: boolean;
}) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles} = themed;
  const { t, language } = useReportTranslation();
  const tr = language.startsWith('tr');
  const [view, setView] = useState<'radar' | 'tiles'>('radar');
  const [width, setWidth] = useState(320);
  const percentiles = report.content_json?.domestic_percentiles as DomesticPercentiles | undefined;
  const supportsPercentiles = group.titleKey in REPORT_PERCENTILE_METRICS;
  const competitions = supportsPercentiles ? reportPercentileCompetitions(percentiles, group.titleKey, unit) : [];
  const competition = scope === 'annual' ? undefined : competitions.find(item => String(item.leagueId) === scope);
  const meta = report.content_json?.metrics_docs?.[0]?.metadata ?? {};
  const stats = Object.entries(meta).flatMap(([metric, value]) => typeof value === 'number' || typeof value === 'string' ? [{metric, value}] : []);
  const points = comparisonPoints(stats, group.points.map(point => point.label), {unit}).filter(hasReportMetric);
  const isErrors = group.titleKey === 'errors_discipline';
  return <View style={styles.metricPage} onLayout={e=>setWidth(e.nativeEvent.layout.width)}>
    <View style={styles.reportControls}>
      <ReportToggle<EnterpriseMetricUnit> testIDPrefix={`player-report-unit-${group.titleKey}`} value={unit} onChange={onUnitChange} options={[
        {value:'perMatch',label:tr?'Maç Başı':'Per Match'},
        {value:'per90',label:tr?'90 Dakika':'Per 90'},
        {value:'total',label:tr?'Toplam':'Total'},
      ]}/>
      {!isErrors && !competition && <ReportToggle<'radar' | 'tiles'> testIDPrefix={`player-report-view-${group.titleKey}`} value={view} onChange={setView} options={[{value:'radar',label:'Radar'},{value:'tiles',label:tr?'Sayılar':'Numbers'}]}/>}
    </View>
    {supportsPercentiles && <ReportPercentileScopeSwitch workspace testIDPrefix={`player-report-scope-${group.titleKey}`} competitions={competitions} scope={scope} onChange={onScopeChange}/>}
    {competition ? <ReportPercentileTiles workspace competition={competition} groupKey={group.titleKey} role={role} onRoleChange={onRoleChange}
      unit={unit} minimumMinutes={percentiles?.minimumMinutes} metricLimit={percentilesUnlocked ? Infinity : reportPercentileLimit(plan)}
      lockedContent={<LockedInsightCard
        reward={reward}
        title={tr ? 'Daha fazla persentil' : 'More percentiles'}
        message={plan === 'No Ads Monthly'
          ? (tr ? 'Pro ile her kategoride sınırsız metrik persentiline erişin.' : 'Get unlimited metric percentiles in every category with Pro.')
          : (tr ? 'Plus ile her kategoride 3 metrik persentili, Pro ile sınırsız erişim.' : 'Get 3 metric percentiles per category with Plus, or unlimited access with Pro.')}
        buttonLabel={t('managePlan', 'Manage Plan')} onOpenPlans={onOpenPlans}
      />}/> : isErrors ? <ErrorsDisciplineTiles workspace points={points} hideTitle expandable={false} /> : view==='radar' ? <View style={styles.radarFrame}>
      <View style={styles.radarAreaHeader}>
        <Text style={styles.radarAreaTitle}>{tr ? 'Performans Profili' : 'Performance Profile'}</Text>
      </View>
      <SpiderChart workspace orderByStrength hideTitle title={t(group.titleKey,group.fallbackTitle)} points={points} Icon={group.Icon} chartSize={Math.max(0,width-26)} />
    </View> : <View style={styles.metricTable}>
      {points.map(point => <View key={point.label} style={styles.metricTile}>
        <Text style={styles.metricLabel}>{String(t(`metric.${point.label}`, {defaultValue: point.label}))}</Text>
        <Text style={styles.metricValue}>{point.label.includes('%') ? formatReportPercent(Number(point.value), tr) : formatReportNumber(Number(point.value), tr)}</Text>
      </View>)}
    </View>}
  </View>;
}

export default function ScoutingReport(props: Props) {
  const { language } = useReportTranslation();
  const locale = reportLanguage(props.report.language, language.startsWith('tr') ? 'tr' : 'en');
  return <ReportLanguageContext.Provider value={locale}>
    <ScoutingReportContent {...props} />
  </ReportLanguageContext.Provider>;
}

function ScoutingReportContent({ visible, onClose, onBeforeFindSimilar, hidePlayerActions = false, player, report: initialReport, plan = 'Free', reloadReport, loadReportSection, onReportUpdate }: Props) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, MUTED} = themed;

  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [activePageKey, setActivePageKey] = useState('player');
  const { t, language } = useReportTranslation();
  const [report,setReport]=useState(initialReport);
  const [rewardToken, setRewardToken] = useState<string | null>(null);
  const [rewardBusy, setRewardBusy] = useState<string | null>(null);
  const [upsellVisit, setUpsellVisit] = useState<object | null>(null);
  const reportKey = JSON.stringify([initialReport.favorite_player_id, initialReport.language, initialReport.version]);
  const reportVisit = useMemo(() => ({preloaded: false}), [visible, reportKey]);
  const canUnlockWithAd = (plan === 'Free' || plan === 'No Ads Monthly') && !!report.rewarded_sections_enabled;
  const canUnlockNarrative = plan === 'Free' && Boolean(loadReportSection)
    && report.content_json?.generation_mode === 'lazy_sections';
  const currentVisit = useRef<typeof reportVisit | null>(null);
  const currentPage = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!visible || !canUnlockWithAd) return;
    currentVisit.current = reportVisit;
    setRewardToken(null);
    AsyncStorage.getItem('auth_token').then(token => {
      if (currentVisit.current !== reportVisit) return;
      if (rewardSessionToken !== token) {
        rewardedSections.clear();
        rewardSessionToken = token;
      }
      setRewardToken(token);
    }).catch(() => {});
    return () => {
      currentVisit.current = null;
    };
  }, [visible, canUnlockWithAd, reportVisit]);
  const unlockKey = (section: string) => JSON.stringify([reportKey, section]);
  const isRewardUnlocked = (section: string) =>
    canUnlockWithAd && !!rewardToken && rewardSessionToken === rewardToken && rewardedSections.has(unlockKey(section));
  const watchForSection = async (section: string, pageKey: string) => {
    if (!rewardToken || currentVisit.current !== reportVisit || currentPage.current !== pageKey || isRewardUnlocked(section)) return;
    const lease = acquireAdPresentation();
    if (!lease) return;
    const active = () => currentVisit.current === reportVisit && currentPage.current === pageKey;
    setRewardBusy(section);
    try {
      const result = await showRewardedSafely(active);
      if (result === 'rewarded' && rewardSessionToken === rewardToken) {
        rewardedSections.add(unlockKey(section));
      } else if (result === 'unavailable' && active()) {
        setUpsellVisit(reportVisit);
      }
    } finally {
      releaseAdPresentation(lease);
      setRewardBusy(null);
    }
  };
  const rewardButton = (section: string, pageKey: string): SectionRewardButton | undefined => rewardToken && canUnlockWithAd ? {
    label: rewardBusy === section
      ? t('scoutingRewardLoading', 'Loading ad…')
      : t('scoutingRewardWatch', 'Watch ad to unlock'),
    loading: rewardBusy === section,
    disabled: rewardBusy !== null,
    onPress: () => { void watchForSection(section, pageKey); },
    prepare: () => {
      if (!visible || currentPage.current !== pageKey || reportVisit.preloaded || isRewardUnlocked(section)) return;
      reportVisit.preloaded = true;
      preloadRewarded();
    },
  } : undefined;
  const strengthsUnlocked = isRewardUnlocked('strengths');
  const weaknessesUnlocked = isRewardUnlocked('weaknesses');
  const developmentUnlocked = isRewardUnlocked('role_usage');
  const [percentileScope, setPercentileScope] = useState('annual');
  const [percentileRole, setPercentileRole] = useState('');
  const [metricUnits, setMetricUnits] = useState<Record<string, EnterpriseMetricUnit>>({});
  useEffect(() => {
    if (!visible) return;
    setPercentileScope('annual'); setPercentileRole(''); setMetricUnits({});
  }, [visible, initialReport.favorite_player_id, initialReport.language]);
  const [retryToken,setRetryToken]=useState(0);
  const reloadReportRef=useRef(reloadReport),loadReportSectionRef=useRef(loadReportSection),onReportUpdateRef=useRef(onReportUpdate);
  reloadReportRef.current=reloadReport;loadReportSectionRef.current=loadReportSection;onReportUpdateRef.current=onReportUpdate;
  useEffect(()=>setReport(initialReport),[initialReport]);
  useEffect(()=>{
    if(!visible||report.status!=='processing'||report.content_json?.generation_mode==='lazy_sections'||!reloadReportRef.current)return;
    let cancelled=false;let timer:ReturnType<typeof setTimeout>;
    const poll=()=>{timer=setTimeout(async()=>{try{const next=await reloadReportRef.current!();if(cancelled)return;setReport(next);onReportUpdateRef.current?.(next);if(next.status==='processing')poll();}catch{if(!cancelled)poll();}},2000);};
    poll();return()=>{cancelled=true;clearTimeout(timer);};
  },[visible,report.status,report.content_json?.generation_mode,retryToken]);
  const retryReport=useCallback(async()=>{if(!reloadReportRef.current)return;const next=await reloadReportRef.current();setReport(next);onReportUpdateRef.current?.(next);setRetryToken(value=>value+1);},[]);
  const analysisReady=report.status==='ready'&&!!report.content;
  const analysisFailed=report.status==='failed'||report.status==='error';
  const narrativeState=(section:'strengths'|'weaknesses'|'role_usage')=>report.content_json?.sections?.[section]?.status;
  const narrativeReady=(section:'strengths'|'weaknesses'|'role_usage')=>(narrativeState(section)==='ready'&&reportScopeMatches(report.content_json?.sections?.[section],(plan !== 'Free' || isRewardUnlocked(section))))||(!report.content_json?.generation_mode&&analysisReady);
  const narrativeFailed=(section:'strengths'|'weaknesses'|'role_usage')=>narrativeState(section)==='failed'||(!report.content_json?.generation_mode&&analysisFailed);
  const applyReport=useCallback((next:ScoutingReportResponse)=>{setReport(next);onReportUpdateRef.current?.(next);},[]);
  const retrySection=useCallback(async(section:'strengths'|'weaknesses'|'role_usage')=>{
    if(!loadReportSectionRef.current)return retryReport();
    setRetryToken(value=>value+1);
  },[retryReport]);

  const [pagerWidth, setPagerWidth] = useState<number>(0);
  const listRef = useRef<FlatList<PageItem> | null>(null);
  const tabsRef = useRef<ScrollView | null>(null);
  const tabOffsets = useRef<Record<string, { x: number; width: number }>>({});
  const [tabRailWidth, setTabRailWidth] = useState(0);
  const visiblePageIndex = useRef(0);

  const parsed = useMemo(() => parseReportText(report?.content || ''), [report?.content]);
  const reportDisplayPlayer = useMemo(() => buildReportDisplayPlayer(player, report), [player, report]);
  const spiderGroups = useMemo(() => buildSpiderGroupsFromReport(report), [report]);

  const openPlanManagement = useCallback(() => {
    onClose();
    requestAnimationFrame(() => navigation.navigate('ManagePlan'));
  }, [navigation, onClose]);

  useEffect(() => {
    if (!visible) return;
    setActivePageKey('player');
    visiblePageIndex.current = 0;
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    tabsRef.current?.scrollTo({ x: 0, animated: false });
  }, [visible, initialReport.favorite_player_id, initialReport.language]);

  const pages = useMemo<PageItem[]>(() => {
    const playerPage: PageItem = {
      key: 'player',
      title: t('player', 'Player'),
      node: (
        <View style={styles.playerPage}>
          <PlayerCard portfolio reportOverview hideActions={hidePlayerActions} player={reportDisplayPlayer} beforeFindSimilar={async()=>{onClose();await onBeforeFindSimilar?.();await new Promise<void>(resolve=>setTimeout(resolve,350));}} />

          <Text style={styles.createdByTitle}>
            {!!t('createdByPrefix', { defaultValue: '' }) && (
              <Text style={styles.createdByPrefix}>
                {t('createdByPrefix')}{' '}
              </Text>
            )}

            <Text style={styles.brandScout}>{t('brandScout', 'Scout')}</Text>
            <Text style={styles.brandWise}>{t('brandWise', 'Wise')}</Text>

            {!!t('createdBySuffix', { defaultValue: '' }) && (
              <Text style={styles.createdByPrefix}>
                {' '}{t('createdBySuffix')}
              </Text>
            )}
          </Text>
        </View>
      ),
    };

    const strengthsPage: PageItem = {
      key: 'strengths',
      title: t('strengths', 'Strengths'),
      node: (
        <View style={{ gap: 10 }}>
          {!narrativeReady('strengths') ? <ReportAnalysisState failed={narrativeFailed('strengths')} onRetry={()=>retrySection('strengths')}/> : parsed.strengths.length === 0 ? (
            <Text style={{ color: MUTED }}>
              {t('noStrengthsFound', 'No strengths section found.')}
            </Text>
          ) : (
            parsed.strengths.slice(0, plan === 'Free' && !strengthsUnlocked ? 1 : 2).map((s, i) => (
              <NarrativeBulletRow
                key={`${i}-${s}`}
                item={s}
                index={i}
                section="strengths"
                translate={t}
              />
            ))
          )}
          {narrativeReady('strengths') && plan === 'Free' && !strengthsUnlocked ? <LockedInsightCard
            reward={canUnlockNarrative ? rewardButton('strengths', 'strengths') : undefined}
            title={t('lockedMoreStrengthsTitle', 'More Strengths')}
            message={t('lockedMoreStrengthsBody', 'Switch to Plus or Pro to reveal more strengths.')}
            buttonLabel={t('managePlan', 'Manage Plan')}
            onOpenPlans={openPlanManagement}
          /> : null}
        </View>
      ),
    };

    const weaknessesPage: PageItem = {
      key: 'weaknesses',
      title: t('weakness_concerns', 'Weakness & Concerns'),
      node: (
        <View style={{ gap: 10 }}>
          {!narrativeReady('weaknesses') ? <ReportAnalysisState failed={narrativeFailed('weaknesses')} onRetry={()=>retrySection('weaknesses')}/> : parsed.weaknesses.length === 0 ? (
            <Text style={{ color: MUTED }}>
              {t('noConcernsFound', 'No concerns section found.')}
            </Text>
          ) : (
            parsed.weaknesses.slice(0, plan === 'Free' && !weaknessesUnlocked ? 1 : 2).map((s, i) => (
              <NarrativeBulletRow
                key={`${i}-${s}`}
                item={s}
                index={i}
                section="weaknesses"
                translate={t}
              />
            ))
          )}
          {narrativeReady('weaknesses') && plan === 'Free' && !weaknessesUnlocked ? <LockedInsightCard
            reward={canUnlockNarrative ? rewardButton('weaknesses', 'weaknesses') : undefined}
            title={t('lockedMoreWeaknessesTitle', 'More Weaknesses')}
            message={t('lockedMoreWeaknessesBody', 'Switch to Plus or Pro to reveal more weaknesses.')}
            buttonLabel={t('managePlan', 'Manage Plan')}
            onOpenPlans={openPlanManagement}
          /> : null}
        </View>
      ),
    };

    const pitchSource = getReportPositionSource(reportDisplayPlayer, report);
    const hasPitchMap = Object.keys(pitchSource.counts).length > 0 || pitchSource.namesSeen.length > 0;
    const primaryPhaseRole = roleShortLabel(
      reportDisplayPlayer.meta?.primaryPositionCode ||
      Object.entries(pitchSource.counts).sort((a, b) => b[1] - a[1])[0]?.[0] ||
      pitchSource.namesSeen[0],
    );
    const pitchMapPage: PageItem | null = hasPitchMap
      ? {
          key: 'pitch-map',
          title: t('pitchMap', 'Pitch Map'),
          node: (
            <PlayerPitchMap workspace vertical player={{ ...reportDisplayPlayer,
              meta: { ...reportDisplayPlayer.meta, positionCounts: pitchSource.counts,
                positionNamesSeen: pitchSource.namesSeen, positionCountTotal: pitchSource.total } }} />
          ),
        }
      : null;

    const roleBullets = parsed.conclusion.map((item, index) => ({item, index})).filter(({item, index}) => {
      const title = parseNarrativeBullet(item, 'conclusion', index, t).title
        .toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[*_]/g, '').trim();
      if (/^(kullanim onerisi|usage recommendation|usage advice)$/.test(title)) return false;
      if (plan === 'Free' && !developmentUnlocked && /^(gelisim odagi|development focus|topsuz oyunda|out of possession)$/.test(title)) return false;
      return true;
    });
    const roleUsagePage: PageItem = {
      key: 'conclusion',
      title: t('role_usage', 'Role & Usage'),
      node: (
        <View style={{ gap: 10 }}>
          {!narrativeReady('role_usage') ? <ReportAnalysisState failed={narrativeFailed('role_usage')} onRetry={()=>retrySection('role_usage')}/> : roleBullets.length === 0 ? (
            <Text style={{ color: MUTED }}>
              {t('noConclusionFound', 'No conclusion found.')}
            </Text>
          ) : (
            roleBullets.map(({item: s, index: i}) => (
              <NarrativeBulletRow
                key={`${i}-${s}`}
                item={s}
                index={i}
                section="conclusion"
                translate={t}
              />
            ))
          )}
          {narrativeReady('role_usage') && plan === 'Free' && !developmentUnlocked ? <LockedInsightCard
            reward={canUnlockNarrative ? rewardButton('role_usage', 'conclusion') : undefined}
            title={t('lockedRoleUsageDetailsTitle', 'Development Focus and Out of Possession')}
            message={t('lockedRoleUsageDetailsBody', 'Switch to Plus or Pro to reveal both sections.')}
            buttonLabel={t('managePlan', 'Manage Plan')}
            onOpenPlans={openPlanManagement}
          /> : null}
        </View>
      ),
    };

    const phasePages: PageItem[] = [true, false].map(possession => {
      const title = language.startsWith('tr')
        ? possession ? 'Toplu Oyun' : 'Topsuz Oyun'
        : possession ? 'In Possession' : 'Out of Possession';
      const pageKey = possession ? 'in-possession' : 'out-of-possession';
      const roleKey = (role: string) => JSON.stringify(['role', pageKey, role]);
      return {
        key: pageKey, title,
        node: <View style={{ gap: 12 }}>
          <ReportPhaseDistributions
            phases={report.content_json?.phase_distributions || []}
            possession={possession}
            free={plan === 'Free'}
            primaryRole={primaryPhaseRole}
            onOpenPlans={openPlanManagement}
            isRoleUnlocked={role => isRewardUnlocked(roleKey(role))}
            rewardForRole={role => rewardButton(roleKey(role), pageKey)}
          />
        </View>,
      };
    });
    const out: PageItem[] = [playerPage, ...(pitchMapPage ? [pitchMapPage] : []), roleUsagePage, ...phasePages, strengthsPage, weaknessesPage];

    spiderGroups.forEach(g => {
      const title = t(g.titleKey, g.fallbackTitle);
      const hasCompetition = g.titleKey in REPORT_PERCENTILE_METRICS
        && !!reportPercentileCompetition(report.content_json?.domestic_percentiles, percentileScope);
      const pageKey = `metrics-${g.titleKey}`;
      const percentileKey = JSON.stringify(['percentiles', g.titleKey, percentileScope]);
      const node = <ReportMetricPage group={g} report={report}
        plan={plan} onOpenPlans={openPlanManagement}
        reward={hasCompetition ? rewardButton(percentileKey, pageKey) : undefined}
        percentilesUnlocked={isRewardUnlocked(percentileKey)} scope={percentileScope} onScopeChange={setPercentileScope} role={percentileRole} onRoleChange={setPercentileRole}
        unit={metricUnits[g.titleKey] || (hasCompetition ? 'per90' : 'perMatch')}
        onUnitChange={unit => setMetricUnits(current => ({...current, [g.titleKey]: unit}))}/>;

      out.push({ key: pageKey, title, node });
    });

    return out;
  }, [reportDisplayPlayer, report, parsed, spiderGroups, t, language, strengthsUnlocked, weaknessesUnlocked, developmentUnlocked, rewardToken, rewardBusy, canUnlockWithAd, canUnlockNarrative, visible, reportVisit, openPlanManagement, plan, analysisReady, analysisFailed, retryReport, retrySection, onClose, onBeforeFindSimilar, hidePlayerActions, themed, percentileScope, percentileRole, metricUnits]);

  const page = Math.max(0, pages.findIndex(item => item.key === activePageKey));
  const activeNarrativeSection = pages[page]?.key === 'strengths' ? 'strengths' : pages[page]?.key === 'weaknesses' ? 'weaknesses' : pages[page]?.key === 'conclusion' ? 'role_usage' : null;
  currentPage.current = pages[page]?.key;
  const activeRewardUnlocked = activeNarrativeSection ? isRewardUnlocked(activeNarrativeSection) : false;
  const activeSectionReady = activeNarrativeSection ? narrativeReady(activeNarrativeSection) : false;
  useEffect(() => {
    const loadSection = loadReportSectionRef.current;
    const reload = reloadReportRef.current;
    if (!visible || !activeNarrativeSection || !loadSection || !reload ||
      activeSectionReady || report.content_json?.generation_mode !== 'lazy_sections') return;
    const section = activeNarrativeSection;
    const needsPaidScope = plan !== 'Free' || activeRewardUnlocked;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    const refresh = async (requestSection: boolean) => {
      try {
        const next = await (requestSection ? loadSection(section, activeRewardUnlocked) : reload());
        if (cancelled) return;
        applyReport(next);
        const state = next.content_json?.sections?.[section];
        if (state?.status === 'failed' || (state?.status === 'ready' && reportScopeMatches(state, needsPaidScope))) return;
        timer = setTimeout(() => { void refresh(false); }, 2000);
      } catch {
        if (!cancelled) timer = setTimeout(() => { void refresh(requestSection); }, 5000);
      }
    };
    void refresh(true);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [visible, activeNarrativeSection, report.content_json?.generation_mode, activeSectionReady,
    applyReport, retryToken, plan, activeRewardUnlocked, reportVisit]);

  const last = pages.length - 1;
  useEffect(() => {
    if (!visible || !pagerWidth || visiblePageIndex.current === page) return;
    visiblePageIndex.current = page;
    listRef.current?.scrollToOffset({ offset: page * pagerWidth, animated: false });
  }, [visible, page, pagerWidth]);

  useEffect(() => {
    const tab = tabOffsets.current[activePageKey];
    if (visible && tab && tabRailWidth) {
      tabsRef.current?.scrollTo({ x: Math.max(0, tab.x + tab.width / 2 - tabRailWidth / 2), animated: true });
    }
  }, [visible, activePageKey, tabRailWidth]);

  const scrollToPage = (index: number) => {
    const next = Math.max(0, Math.min(last, index));
    visiblePageIndex.current = next;
    setActivePageKey(pages[next].key);
    if (pagerWidth > 0) listRef.current?.scrollToOffset({ offset: next * pagerWidth, animated: false });
  };

  const onPagerLayout = (e: LayoutChangeEvent) => {
    const { width } = e.nativeEvent.layout;
    if (width > 0 && width !== pagerWidth) setPagerWidth(width);
  };

  const onSwipeEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!pagerWidth) return;
    const next = Math.max(0, Math.min(last, Math.round(e.nativeEvent.contentOffset.x / pagerWidth)));
    visiblePageIndex.current = next;
    setActivePageKey(pages[next].key);
  };

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { paddingTop: Math.max(8, insets.top), paddingBottom: Math.max(8, insets.bottom) }]}>
        <View style={styles.card} testID="player-report-workspace" accessibilityViewIsModal>
          <View style={styles.header}>
            <ReportIdentity name={reportDisplayPlayer.name} imageUrl={portraitUrl(reportDisplayPlayer.meta?.imageUrl)} />
            <Pressable testID="player-report-close" onPress={onClose} accessibilityRole="button"
              accessibilityLabel={t('closeScoutingReport', 'Close scouting report')}
              style={({ pressed }) => [styles.navBtn, pressed && styles.pressed]}>
              <X size={21} color={MUTED} />
            </Pressable>
          </View>

          <View style={styles.tabRail} onLayout={event => setTabRailWidth(event.nativeEvent.layout.width)}>
            <ScrollView ref={tabsRef} horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabs} accessibilityRole="tablist">
              {pages.map((item, index) => {
                const selected = index === page;
                return <Pressable key={item.key} testID={`player-report-tab-${item.key}`} accessibilityRole="tab"
                  accessibilityState={{ selected }} onPress={() => scrollToPage(index)}
                  onLayout={event => { tabOffsets.current[item.key] = event.nativeEvent.layout; }}
                  style={({ pressed }) => [styles.tab, selected && styles.selectedTab, pressed && styles.pressed]}>
                  <Text style={[styles.tabLabel, selected && styles.selectedLabel]}>{item.title}</Text>
                </Pressable>;
              })}
            </ScrollView>
          </View>

          <View onLayout={onPagerLayout} style={styles.pager}>
            {pagerWidth > 0 && <FlatList
              key={pagerWidth}
              ref={listRef}
              data={pages}
              keyExtractor={item => item.key}
              horizontal
              pagingEnabled
              initialScrollIndex={page}
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={onSwipeEnd}
              getItemLayout={(_, index) => ({ length: pagerWidth, offset: pagerWidth * index, index })}
              extraData={page}
              renderItem={({ item, index }) => (
                <View testID={`player-report-page-${item.key}`} style={{ width: pagerWidth, height: '100%' }}
                  accessibilityElementsHidden={index !== page} importantForAccessibility={index !== page ? 'no-hide-descendants' : 'auto'}>
                  {item.key === 'pitch-map'
                    ? <View style={styles.pitchPageBody}>{item.node}</View>
                    : <ScrollView contentContainerStyle={styles.pageBody}>{item.node}</ScrollView>}
                </View>
              )}
            />}
          </View>

          <View style={styles.footer}>
            <Pressable testID="player-report-prev" accessibilityRole="button" disabled={page === 0}
              accessibilityLabel={t('previousSection', 'Previous section')} onPress={() => scrollToPage(page - 1)}
              style={[styles.navBtn, page === 0 && styles.disabled]}>
              <ChevronLeft size={19} color={MUTED} />
            </Pressable>
            <Text style={styles.footerLabel} numberOfLines={1}>{pages[page]?.title}</Text>
            <Pressable testID="player-report-next" accessibilityRole="button" disabled={page === last}
              accessibilityLabel={t('nextSection', 'Next section')} onPress={() => scrollToPage(page + 1)}
              style={[styles.navBtn, page === last && styles.disabled]}>
              <ChevronRight size={19} color={MUTED} />
            </Pressable>
          </View>
        </View>
      </View>
      <PlusProUpsellScreen visible={visible && upsellVisit === reportVisit} onClose={() => setUpsellVisit(null)}
        subtitle={t('scoutingRewardUnavailable', 'No ad available right now. Try again later or unlock this section with Plus or Pro.')}
        onViewPlans={() => { setUpsellVisit(null); openPlanManagement(); }} />
    </Modal>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const { BG, CARD, TEXT, MUTED, JADE, LINE, PANEL, RAIL, SELECTED } = colors;
  return {
    MUTED, ACCENT: JADE,
    styles: StyleSheet.create({
      backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,.60)', alignItems: 'center', paddingHorizontal: 8 },
      card: { flex: 1, minHeight: 0, width: '100%', maxWidth: 680, backgroundColor: BG, borderWidth: 1, borderColor: LINE },
      header: { minHeight: 62, paddingLeft: 12, paddingRight: 4, paddingVertical: 8, flexDirection: 'row',
        alignItems: 'center', justifyContent: 'space-between', gap: 8, borderBottomWidth: 1, borderColor: LINE, backgroundColor: RAIL },
      reportPlayer: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
      reportPortraitFrame: { width: 38, height: 42, flexShrink: 0, borderWidth: 1, borderColor: LINE,
        backgroundColor: PANEL, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
      reportPortrait: { width: '100%', height: '100%' },
      reportPortraitInitials: { color: JADE, fontSize: 13, fontWeight: '700' },
      reportIdentity: { flex: 1, minWidth: 0, gap: 2 },
      reportLabel: { color: MUTED, fontSize: 12, fontWeight: '500' },
      reportName: { color: TEXT, fontSize: 17, fontWeight: '600' },
      navBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
      pressed: { opacity: 0.75 },
      disabled: { opacity: 0.35 },
      tabRail: { backgroundColor: RAIL, borderBottomWidth: 1, borderColor: LINE },
      tabs: { paddingHorizontal: 8, alignItems: 'stretch' },
      tab: { justifyContent: 'center', alignItems: 'center', minHeight: 46, paddingHorizontal: 10, paddingVertical: 8,
        borderBottomWidth: 2, borderColor: 'transparent' },
      selectedTab: { borderColor: JADE, backgroundColor: SELECTED },
      tabLabel: { color: MUTED, fontSize: 12, fontWeight: '600' },
      selectedLabel: { color: JADE },
      pager: { flex: 1, minHeight: 0 },
      pageBody: { padding: 12, paddingBottom: 16 },
      pitchPageBody: { flex: 1, minHeight: 0, padding: 12 },
      footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4,
        borderTopWidth: 1, borderColor: LINE, backgroundColor: RAIL },
      footerLabel: { flex: 1, color: MUTED, fontSize: 12, textAlign: 'center' },
      playerPage: { gap: 14 },
      createdByTitle: { color: MUTED, fontSize: 12, lineHeight: 18, textAlign: 'center' },
      createdByPrefix: { color: MUTED },
      brandScout: { color: TEXT, fontWeight: '600' },
      brandWise: { color: JADE, fontWeight: '600' },
      metricPage: { gap: 10, width: '100%' },
      reportControls: { gap: 7, padding: 8, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
      metricSwitch: { flexDirection: 'row', gap: 4 },
      metricOption: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', padding: 6, borderWidth: 1, borderColor: LINE, backgroundColor: CARD },
      metricActive: { backgroundColor: SELECTED, borderColor: JADE },
      metricOptionLabel: { color: MUTED, fontSize: 12, fontWeight: '600', textAlign: 'center' },
      radarFrame: { width: '100%', alignItems: 'center', borderWidth: 1, borderColor: LINE, backgroundColor: PANEL, paddingBottom: 8 },
      radarAreaHeader: { alignSelf: 'stretch', padding: 12, borderBottomWidth: 1, borderColor: LINE, backgroundColor: RAIL },
      radarAreaTitle: { color: TEXT, fontSize: 14, fontWeight: '600' },
      metricTable: { backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
      metricTile: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: LINE },
      metricLabel: { color: TEXT, flex: 1, fontSize: 13 },
      metricValue: { color: JADE, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
      narrativeRow: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
      narrativeHeader: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: LINE, backgroundColor: RAIL },
      narrativeBody: { padding: 14, gap: 9 },
      assessmentBody: { minHeight: 94 },
      narrativeText: { color: TEXT, fontSize: 15, lineHeight: 23 },
      narrativeBullet: { color: JADE, fontSize: 14, lineHeight: 21 },
      narrativeSentence: { flexDirection: 'row', gap: 8 },
      narrativeSentenceText: { flex: 1 },
      narrativeTitle: { color: TEXT, fontSize: 15, fontWeight: '600' },
      lockedInsight: { gap: 10, padding: 12, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
      lockedInsightHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
      lockedInsightTitle: { flex: 1, color: TEXT, fontSize: 14, fontWeight: '600' },
      lockedInsightText: { color: MUTED, fontSize: 13, lineHeight: 19 },
      lockedPlanPlus: { color: TEXT, fontWeight: '600' },
      lockedPlanPro: { color: JADE, fontWeight: '600' },
      lockedInsightButton: { minHeight: 44, borderWidth: 1, borderColor: JADE, backgroundColor: SELECTED,
        alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
      lockedInsightButtonText: { color: JADE, fontSize: 13, fontWeight: '600', textAlign: 'center' },
      rewardButton: { flexDirection: 'row', gap: 7 },
      rewardButtonText: { color: JADE },
      secondaryPlanButton: { backgroundColor: CARD, borderColor: LINE },
      secondaryPlanButtonText: { color: TEXT },
      analysisState: { minHeight: 140, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 12,
        borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
      analysisStateText: { color: MUTED, fontSize: 13, lineHeight: 20, textAlign: 'center' },
      analysisRetry: { minHeight: 44, borderWidth: 1, borderColor: LINE, backgroundColor: SELECTED,
        paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
      analysisRetryText: { color: JADE, fontSize: 13, fontWeight: '600' },
    }),
  };
});
