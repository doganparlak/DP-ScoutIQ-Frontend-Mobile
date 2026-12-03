import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { Check,Minus,X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable,StyleSheet,Text,View,type StyleProp,type ViewStyle } from 'react-native';


type Props = {
  onOpenPlans: () => void;
  onClose: () => void;
  worldCupMode?: boolean;
  playerContext?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
};

export default function PlanDiscoveryNudge({
  onOpenPlans,
  onClose,
  worldCupMode = false,
  playerContext = false,
  containerStyle,
}: Props) {
  const themed = useThemedStyles(getModuleTheme);
  const {WORLD_CUP_COLORS, JADE, MUTED, styles} = themed;

  const { t } = useTranslation();
  const accent = worldCupMode ? WORLD_CUP_COLORS.lavender : JADE;
  const available = () => <Check size={15} color={accent} strokeWidth={2} />;
  const rows = [
    { label: t('planFeatures_NoAdsMonthly', 'Ad-free'), plus: available(), pro: available() },
    { label: t('planFeatures_DetailedReports', 'Detailed reports'), plus: available(), pro: available() },
    {
      label: t('plusProComparisonPlayers', 'Player comparison'),
      plus: <Text style={styles.valueText}>{playerContext ? t('plusProThreePlayers', '3 players') : t('plusProExtended', 'Extended')}</Text>,
      pro: <Text style={styles.valueText}>{playerContext ? t('plusProThreeOrFourPlayers', '3 or 4 players') : t('plusProDetailed', 'Detailed')}</Text>,
    },
    playerContext ? {
      label: t('planFeatures_CustomComparison', 'Customizable comparison'),
      plus: <Minus size={15} color={MUTED} />,
      pro: available(),
    } : {
      label: t('plusProLeagueAnalysis', 'League analysis'),
      plus: <Text style={styles.valueText}>{t('plusProExtended', 'Extended')}</Text>,
      pro: <Text style={styles.valueText}>{t('plusProDetailed', 'Detailed')}</Text>,
    },
    { label: t('plusProChatAccess', 'ScoutWise Pro'), plus: <Text style={styles.valueText}>{t('plusProLimited', 'Limited')}</Text>, pro: available() },
  ];

  return (
    <View
      testID="plan-discovery-nudge" style={[styles.container, worldCupMode && { borderColor: accent }, containerStyle]}
    >
      <View style={styles.topRow}>
        <Text accessibilityRole="header" style={styles.title}>{t('playerCardPlanNudgeTitle', 'Discover Plus & Pro')}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t('close', 'Close')} onPress={onClose}
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
          <X size={18} color={MUTED} />
        </Pressable>
      </View>

      <View style={styles.table}>
        <View style={[styles.tableRow, styles.tableHeader]}>
          <View style={styles.featureCell} />
          <View style={styles.valueCell}>
            <Text style={styles.plusText}>{t('plusPlanName', 'PLUS')}</Text>
          </View>
          <View style={[styles.valueCell, styles.proCell]}>
            <Text style={styles.proText}>{t('proPlanName', 'PRO')}</Text>
          </View>
        </View>
        {rows.map((row) => (
          <View key={row.label} style={[styles.tableRow, styles.tableBorder]}>
            <View style={styles.featureCell}>
              <Text style={styles.featureText}>{row.label}</Text>
            </View>
            <View style={styles.valueCell}>{row.plus}</View>
            <View style={styles.valueCell}>{row.pro}</View>
          </View>
        ))}
      </View>

      <Pressable
        accessibilityRole="button" onPress={onOpenPlans}
        style={({ pressed }) => [styles.button, worldCupMode && { borderColor: accent }, pressed && styles.pressed]}
      >
        <Text style={styles.buttonText}>{t('viewPlans', 'View Plans')}</Text>
      </Pressable>
    </View>
  );
}


const getModuleTheme = createThemedStyles(({ CARD, JADE, LINE, MUTED, PANEL, SELECTED, TABLE_HEADER, TEXT, WORLD_CUP_COLORS }: ThemeColors) => ({
  JADE, MUTED, WORLD_CUP_COLORS,
  styles: StyleSheet.create({
    container: { marginTop: 12, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL, padding: 12, gap: 10 },
    topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    title: { flex: 1, color: TEXT, fontSize: 15, lineHeight: 20, fontWeight: '600' },
    close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    table: { borderWidth: 1, borderColor: LINE, backgroundColor: CARD },
    tableRow: { minHeight: 40, flexDirection: 'row', alignItems: 'stretch' },
    tableHeader: { minHeight: 36, backgroundColor: TABLE_HEADER },
    tableBorder: { borderTopWidth: 1, borderTopColor: LINE },
    featureCell: { flex: 1.4, minWidth: 0, justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 5 },
    valueCell: { flex: 0.72, minWidth: 0, alignItems: 'center', justifyContent: 'center',
      paddingHorizontal: 4, paddingVertical: 4, borderLeftWidth: 1, borderLeftColor: LINE },
    proCell: { backgroundColor: SELECTED },
    plusText: { color: TEXT, fontSize: 12, fontWeight: '600' },
    proText: { color: JADE, fontSize: 12, fontWeight: '600' },
    featureText: { color: TEXT, fontSize: 12, lineHeight: 16, fontWeight: '600' },
    valueText: { color: MUTED, fontSize: 11, lineHeight: 15, textAlign: 'center' },
    button: { minHeight: 44, borderWidth: 1, borderColor: LINE, backgroundColor: SELECTED,
      alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
    buttonText: { color: JADE, fontSize: 13, fontWeight: '600' },
    pressed: { opacity: 0.8 },
  }),
}));
