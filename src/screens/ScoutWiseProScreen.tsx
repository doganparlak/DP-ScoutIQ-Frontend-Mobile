import { ProButton } from '@/components/ProWorkspaceControls';
import { createThemedStyles, useThemedStyles } from '@/theme';
import { useNavigation } from '@react-navigation/native';
import { ArrowLeft } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export default function ScoutWiseProScreen() {
  const { styles, JADE } = useThemedStyles(getStyles);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const plans = [
    { name: t('proMonthly', 'Pro Monthly'), detail: t('proMonthlySubtitle', 'Flexible billing') },
    { name: t('proYearly', 'Pro Yearly'), detail: t('proYearlySubtitle', 'Best value'), offer: t('proYearlyDiscount', '-30%') },
  ];
  const benefits = [
    t('proBenefitUnlimited', 'Unlimited access to ScoutWise Pro'),
    t('proBenefitFit', 'Team, league and team strategy fit analysis'),
    t('proBenefitSimilar', 'Discover alternative profiles with detailed similar-player analysis'),
    t('proBenefitLeaguePerformance', 'League performance analysis with advanced metrics'),
    t('proBenefitDetailedReports', 'Detailed scouting, pre-match, post-match and team analysis reports'),
    t('proBenefitThreeWay', '3- or 4-player comparison'),
    t('proBenefitCustomComparison', 'Customizable comparison charts'),
    t('proBenefit1', 'Ad-free experience'),
  ];
  return (
    <View style={styles.page} testID="pro-plans-workspace">
      <View style={styles.toolbar}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('proWelcomeGuideTitle', 'ScoutWise Pro')}
          onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('ProHome')} style={styles.back}>
          <ArrowLeft size={16} color={JADE} />
          <Text style={styles.emphasis}>ScoutWise Pro</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.panel}>
          {plans.map(plan => (
            <View key={plan.name} style={styles.plan}>
              <View style={styles.planCopy}>
                <Text style={styles.title}>{plan.name}</Text>
                <Text style={styles.detail}>{plan.detail}</Text>
              </View>
              {plan.offer && <Text style={styles.offer}>{plan.offer}</Text>}
            </View>
          ))}
          <ProButton testID="pro-manage-plan" primary label={t('managePlan', 'Manage plan')}
            onPress={() => navigation.getParent()?.navigate('Profile', { screen: 'ManagePlan' })} />
        </View>
        <View style={styles.panel}>
          <Text accessibilityRole="header" style={styles.title}>{t('proBenefitsTitle', 'Pro Benefits')}</Text>
          {benefits.map(benefit => <Text key={benefit} style={styles.benefit}>{benefit}</Text>)}
        </View>
      </ScrollView>
    </View>
  );
}

const getStyles = createThemedStyles(({ BG, CARD, JADE, LINE, MUTED, PANEL, SELECTED, TEXT }) => ({
  JADE,
  styles: StyleSheet.create({
    page: { flex: 1, backgroundColor: BG },
    toolbar: { paddingHorizontal: 14, borderBottomWidth: 1, borderColor: LINE },
    back: { minHeight: 44, flexDirection: 'row', gap: 6, alignItems: 'center', alignSelf: 'flex-start' },
    emphasis: { color: JADE, fontSize: 13, fontWeight: '600' },
    content: { padding: 14, paddingBottom: 36, gap: 12, width: '100%', maxWidth: 720, alignSelf: 'center' },
    panel: { backgroundColor: PANEL, borderWidth: 1, borderColor: LINE, padding: 12, gap: 10 },
    plan: { borderWidth: 1, borderColor: LINE, backgroundColor: CARD, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
    planCopy: { flex: 1, gap: 3 },
    title: { color: TEXT, fontSize: 15, fontWeight: '600' },
    detail: { color: MUTED, fontSize: 13, lineHeight: 19 },
    offer: { paddingHorizontal: 8, paddingVertical: 4, color: JADE, fontSize: 13, fontWeight: '600', backgroundColor: SELECTED },
    benefit: { color: TEXT, fontSize: 13, lineHeight: 20, paddingTop: 9, borderTopWidth: 1, borderColor: LINE },
  }),
}));
