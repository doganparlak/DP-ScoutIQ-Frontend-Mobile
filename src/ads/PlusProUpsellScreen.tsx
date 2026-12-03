import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import type { NavigationProp } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import { Check,X } from 'lucide-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal,Pressable,ScrollView,StyleSheet,Text,View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { acquireAdPresentation,ownsAdPresentation,releaseAdPresentation } from './presentation';

import type { MainTabsParamList } from '@/types';


type PlusProUpsellProps = {
  visible: boolean;
  presentationOwner?: symbol;
  subtitle?: string;
  onClose: () => void;
  onViewPlans?: () => void;
};

type ComparisonRow = {
  label: string;
  plus: React.ReactNode;
  pro: React.ReactNode;
};

export function PlusProUpsellScreen({ visible, onClose, onViewPlans, presentationOwner, subtitle }: PlusProUpsellProps) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, JADE, MUTED} = themed;

  const { t } = useTranslation();
  const navigation = useNavigation<NavigationProp<MainTabsParamList>>();
  const insets = useSafeAreaInsets();

  const [canPresent, setCanPresent] = React.useState(false);
  const closeRef = React.useRef(onClose); closeRef.current = onClose;
  const ownLease = React.useRef<symbol | null>(null);
  const releaseTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  React.useLayoutEffect(() => {
    if (!visible) { setCanPresent(false); return; }
    clearTimeout(releaseTimer.current);
    const borrowed = ownsAdPresentation(presentationOwner);
    const lease = borrowed ? presentationOwner! : ownsAdPresentation(ownLease.current ?? undefined) ? ownLease.current! : acquireAdPresentation();
    if (!lease) { closeRef.current(); return; }
    ownLease.current = borrowed ? null : lease;
    setCanPresent(true);
    return () => {
      if (!borrowed) releaseTimer.current = setTimeout(() => {
        releaseAdPresentation(lease);
        if (ownLease.current === lease) ownLease.current = null;
      }, 450);
    };
  }, [visible, presentationOwner]);

  const available = (label?: string) => (
    <View style={styles.valueWrap}>
      <Check size={16} color={JADE} strokeWidth={2} />
      {label ? <Text style={styles.valueText}>{label}</Text> : null}
    </View>
  );
  const comparisonRows: ComparisonRow[] = [
    {
      label: t('planFeatures_NoAdsMonthly', 'Ad-free'),
      plus: available(),
      pro: available(),
    },
    {
      label: t('planFeatures_DetailedReports', 'Detailed Reports & Insights'),
      plus: available(),
      pro: available(),
    },
    {
      label: 'ScoutWise Pro',
      plus: available(t('plusProLimited', 'Limited')),
      pro: available(t('plusProUnlimitedUsage', 'Unlimited')),
    },
    {
      label: t('plusProSimilarAnalysis', 'Similar player analysis'),
      plus: available(t('plusProExtended', 'Extended')),
      pro: available(t('plusProComprehensive', 'Comprehensive')),
    },
    {
      label: t('plusProLeagueAnalysis', 'League analysis'),
      plus: available(t('plusProExtended', 'Extended')),
      pro: available(t('plusProDetailed', 'Detailed')),
    },
    {
      label: t('plusProComparisonPlayers', 'Player comparison'),
      plus: available(t('plusProExtended', 'Extended')),
      pro: available(t('plusProDetailed', 'Detailed')),
    },
  ];

  const openPlans = () => {
    if (onViewPlans) {
      onViewPlans();
      return;
    }
    onClose();
    navigation.navigate('Profile', { screen: 'ManagePlan' } as any);
  };

  return (
    <Modal
      visible={visible && canPresent}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
      statusBarTranslucent={false}
    >
      <View testID="plan-upsell-screen" style={styles.safe}>
        <View
          style={[
            styles.topBar,
            {
              minHeight: Math.max(insets.top, 12) + 50,
              paddingTop: Math.max(insets.top, 12),
            },
          ]}
        >
          <Text accessibilityRole="header" style={styles.topBarTitle}>{t('plusProComparisonTitle', 'Compare Plus and Pro')}</Text>
          <Pressable
            testID="plan-upsell-close" onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('close', 'Close')}
            hitSlop={10}
            style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
          >
            <X size={20} color={MUTED} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 20 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.comparisonCard}>
            {subtitle && <Text style={styles.comparisonSubtitle}>{subtitle}</Text>}
            <View style={styles.table}>
              <View style={[styles.tableRow, styles.tableHeader]}>
                <View style={styles.featureCell} />
                <View style={[styles.planCell, styles.plusHeaderCell]}>
                  <Text style={styles.plusHeaderText}>{t('plusPlanName', 'PLUS')}</Text>
                </View>
                <View style={[styles.planCell, styles.proHeaderCell]}>
                  <Text style={styles.proHeaderText}>{t('proPlanName', 'PRO')}</Text>
                </View>
              </View>

              {comparisonRows.map((row, index) => (
                <View key={row.label} style={[styles.tableRow, index > 0 && styles.tableRowBorder]}>
                  <View style={styles.featureCell}>
                    <Text style={styles.featureText}>{row.label}</Text>
                  </View>
                  <View style={[styles.planCell, styles.plusValueCell]}>{row.plus}</View>
                  <View style={[styles.planCell, styles.proValueCell]}>{row.pro}</View>
                </View>
              ))}
            </View>
          </View>

          <Pressable
            testID="plan-upsell-open-plans" onPress={openPlans}
            accessibilityRole="button"
            accessibilityLabel={t('buyNow', 'View Plans')}
            style={({ pressed }) => [styles.plansButton, pressed && styles.plansButtonPressed]}
          >
            <Text style={styles.plansButtonText}>{t('buyNow', 'View Plans')}</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}


const getModuleTheme = createThemedStyles(({ BG, CARD, JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TABLE_HEADER, TEXT }: ThemeColors) => ({
  JADE, MUTED,
  styles: StyleSheet.create({
    safe: { flex: 1, backgroundColor: BG },
    topBar: { paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      gap: 8, backgroundColor: RAIL, borderBottomWidth: 1, borderColor: LINE },
    topBarTitle: { flexShrink: 1, color: TEXT, fontSize: 17, fontWeight: '600' },
    closeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    pressed: { opacity: 0.75 },
    scroll: { flex: 1 },
    scrollContent: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 14, paddingTop: 16 },
    comparisonCard: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    comparisonSubtitle: { color: MUTED, fontSize: 13, lineHeight: 19, padding: 12, borderBottomWidth: 1, borderColor: LINE },
    table: { backgroundColor: CARD },
    tableRow: { minHeight: 52, flexDirection: 'row', alignItems: 'stretch' },
    tableHeader: { minHeight: 42, backgroundColor: TABLE_HEADER },
    tableRowBorder: { borderTopWidth: 1, borderTopColor: LINE },
    featureCell: { flex: 1.35, minWidth: 0, justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 8 },
    planCell: { flex: 0.82, minWidth: 0, alignItems: 'center', justifyContent: 'center', padding: 6,
      borderLeftWidth: 1, borderLeftColor: LINE },
    plusHeaderCell: { backgroundColor: TABLE_HEADER },
    proHeaderCell: { backgroundColor: SELECTED },
    plusValueCell: { backgroundColor: CARD },
    proValueCell: { backgroundColor: PANEL },
    plusHeaderText: { color: TEXT, fontSize: 13, fontWeight: '600' },
    proHeaderText: { color: JADE, fontSize: 13, fontWeight: '600' },
    featureText: { color: TEXT, fontSize: 13, lineHeight: 18, fontWeight: '600' },
    valueWrap: { maxWidth: '100%', alignItems: 'center', justifyContent: 'center', gap: 4 },
    valueText: { color: MUTED, fontSize: 11, lineHeight: 15, textAlign: 'center' },
    plansButton: { minHeight: 48, marginTop: 12, alignItems: 'center', justifyContent: 'center',
      backgroundColor: SELECTED, borderWidth: 1, borderColor: JADE, paddingHorizontal: 12 },
    plansButtonPressed: { opacity: 0.8 },
    plansButtonText: { color: JADE, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  }),
}));
