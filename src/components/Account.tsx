import ConnectedAccounts from '@/components/ConnectedAccounts';
import ThemeToggle from '@/components/ThemeToggle';
import { useLanguage } from '@/context/LanguageProvider';
import { updateMe, type Plan, type Profile, type UILang } from '@/services/api';
import { createThemedStyles, useThemedStyles } from '@/theme';
import { ChevronDown, ChevronRight } from 'lucide-react-native';
import { useRef, useState, type PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';

type Props = PropsWithChildren<{
  plan: Plan;
  profile: Profile | null;
  profileLoading: boolean;
  onOpenPro: () => void;
  onLogout: () => void;
  onOpenPlans: () => void;
  onOpenHelp: () => void;
  navigationLocked?: boolean;
}>;

export default function Account({
  plan, profile, profileLoading, onOpenPro, onLogout, onOpenPlans, onOpenHelp, navigationLocked = false, children,
}: Props) {
  const { styles, JADE, MUTED } = useThemedStyles(getStyles);
  const { t } = useTranslation();
  const { lang, setLang } = useLanguage();
  const tr = lang === 'tr';
  const [expanded, setExpanded] = useState(false);
  const [savingLanguage, setSavingLanguage] = useState(false);
  const languageSavePending = useRef(false);

  const planLabels = {
    'No Ads Monthly': t('noAdsMonthly', 'No Ads Monthly'),
    'Pro Monthly': t('proMonthly', 'Pro Monthly'),
    'Pro Yearly': t('proYearly', 'Pro Yearly'),
    Free: t('free', 'Free'),
  };
  const activePro = !!profile && (plan === 'Pro Monthly' || plan === 'Pro Yearly') &&
    !!profile.subscriptionEndAt && new Date(profile.subscriptionEndAt).getTime() > Date.now();
  const credits = Math.max(0, profile?.freeChatMessagesRemaining ?? 0);
  const needsCredits = !profileLoading && !!profile && !activePro && credits <= 0;

  async function changeLanguage(code: UILang) {
    if (languageSavePending.current || lang === code) return;
    languageSavePending.current = true;
    setSavingLanguage(true);
    try {
      await setLang(code);
      await updateMe({ uiLanguage: code });
    } catch (error) {
      try { await setLang(lang); } catch {}
      Alert.alert(t('languageUpdateFailed', 'Language update failed'), error instanceof Error ? error.message : String(error));
    } finally {
      languageSavePending.current = false;
      setSavingLanguage(false);
    }
  }

  const accountActions = [
    { label: t('helpCenter', 'Help Center'), action: onOpenHelp },
    { label: t('logout', 'Log out'), action: onLogout },
  ];

  return (
    <View style={styles.panel}>
      <View style={styles.toolbar}>
        <Pressable testID="panel-account-toggle" accessibilityRole="button" accessibilityState={{ expanded }}
          disabled={navigationLocked} onPress={() => setExpanded(value => !value)}
          style={({ pressed }) => [styles.heading, pressed && styles.pressed]}>
          <View style={styles.headingText}>
            <Text style={styles.title}>{tr ? 'Hesap ve Ayarlar' : 'Account and Settings'}</Text>
            {profile && <Text style={styles.muted}>{planLabels[plan]}</Text>}
          </View>
          <ChevronDown size={15} color={MUTED} style={expanded && { transform: [{ rotate: '180deg' }] }} />
        </Pressable>
        <Pressable testID="panel-manage-plan" accessibilityRole="button" disabled={navigationLocked}
          onPress={onOpenPlans} style={({ pressed }) => [styles.plan, pressed && styles.pressed]}>
          <Text style={styles.planText}>{t('managePlan', 'Manage Plan')}</Text>
        </Pressable>
      </View>
      {expanded && (
        <View testID="panel-account-settings">
          {profile && <View style={styles.identity}>
            <Text selectable style={styles.label}>{profile.email}</Text>
          </View>}
          <View style={styles.preferences}>
            <View style={styles.preferenceRow}>
              <Text style={styles.muted}>{t('language', 'Language')}</Text>
              <View style={styles.language} accessibilityRole="radiogroup" accessibilityLabel={t('language', 'Language')} accessibilityState={{ busy: savingLanguage }}>
                {(['tr', 'en'] as const).map(code => (
                  <Pressable key={code} testID={`panel-language-${code}`}
                    disabled={savingLanguage || lang === code} accessibilityRole="radio"
                    accessibilityLabel={code === 'tr' ? t('turkish', 'Turkish') : t('english', 'English')}
                    accessibilityState={{ checked: lang === code, disabled: savingLanguage }}
                    onPress={() => void changeLanguage(code)}
                    style={[styles.languageOption, lang === code && styles.languageOn]}>
                    {savingLanguage && lang === code ? <ActivityIndicator size="small" color={JADE} /> : (
                      <Text style={[styles.muted, lang === code && styles.activeText]}>{code.toUpperCase()}</Text>
                    )}
                  </Pressable>
                ))}
              </View>
            </View>
            <ThemeToggle />
          </View>
          {profile && <Pressable testID="panel-pro-access" accessibilityRole="button"
            disabled={navigationLocked} onPress={needsCredits ? onOpenPlans : onOpenPro}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
            <View style={styles.identityText}>
              <Text style={styles.label}>ScoutWise Pro</Text>
              <Text style={styles.muted}>{activePro ? (tr ? 'Sınırsız' : 'Unlimited') : `${credits} ${tr ? 'kredi' : 'credits'}`}</Text>
            </View>
            {needsCredits && <Text style={styles.activeText}>{tr ? 'Planı yükselt' : 'Upgrade plan'}</Text>}
            <ChevronRight size={16} color={MUTED} />
          </Pressable>}
          <ConnectedAccounts disabled={navigationLocked} />
          {accountActions.map(({ label, action }, index) => (
            <Pressable key={label} testID={`panel-account-action-${index}`} accessibilityRole="button"
              disabled={navigationLocked} onPress={action} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
              <Text style={[styles.label, styles.identityText]}>{label}</Text>
              <ChevronRight size={16} color={MUTED} />
            </Pressable>
          ))}
          {children}
        </View>
      )}
    </View>
  );
}

const getStyles = createThemedStyles(({ CARD, JADE, LINE, MUTED, PANEL, SELECTED, TEXT }) => ({
  JADE, MUTED,
  styles: StyleSheet.create({
    panel: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, paddingHorizontal: 10, paddingVertical: 4 },
    heading: { flexGrow: 1, flexBasis: 152, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, paddingVertical: 5, minHeight: 44 },
    headingText: { flex: 1, minWidth: 0, gap: 3 },
    plan: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 5, borderLeftWidth: 1, borderColor: LINE },
    planText: { color: JADE, fontSize: 11, fontWeight: '600' },
    title: { color: TEXT, fontSize: 15, fontWeight: '600' },
    identity: { padding: 12, borderTopWidth: 1, borderColor: LINE, gap: 4 },
    identityText: { flex: 1, minWidth: 0, gap: 3 },
    label: { color: TEXT, fontSize: 13, fontWeight: '600' },
    muted: { color: MUTED, fontSize: 12 },
    preferences: { paddingHorizontal: 12, paddingVertical: 8, gap: 8, borderTopWidth: 1, borderColor: LINE },
    preferenceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    language: { flexDirection: 'row', borderWidth: 1, borderColor: LINE, backgroundColor: CARD },
    languageOption: { minWidth: 45, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    languageOn: { backgroundColor: SELECTED },
    activeText: { color: JADE, fontSize: 12, fontWeight: '600' },
    action: { flexDirection: 'row', alignItems: 'center', minHeight: 46, gap: 10, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, borderColor: LINE },
    pressed: { backgroundColor: SELECTED },
  }),
}));
