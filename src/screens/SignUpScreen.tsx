import SocialAuthButtons from '@/components/SocialAuthButtons';
import { linkSocialAccount, registerSocialAccount, saveSocialSession, SocialAuthError } from '@/services/socialAuth';
import { useLanguage } from '@/context/LanguageProvider';
import { AuthPage, authFormStyles } from '@/components/AuthPage';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { useNavigation,useRoute,type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Check,Eye,EyeOff } from 'lucide-react-native';
import { useMemo,useRef,useState } from 'react';
import {
ActivityIndicator,
Alert,
Keyboard,
Linking,
Platform,
Pressable,
StyleSheet,
Text,
TextInput,
View
} from 'react-native';

import { DataUsageDialog } from '@/components/DataUsage';
import { requestSignupCode,signUp,validateReferralCode } from '@/services/api';
import { RootStackParamList } from '@/types';
import { useTranslation } from 'react-i18next';

type Nav = NativeStackNavigationProp<RootStackParamList, 'SignUp'>;

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LEGAL_URLS = {
  en: {
    privacy: 'https://scoutwise.ai/legal/privacy/en',
    terms: 'https://scoutwise.ai/legal/terms/en',
  },
  tr: {
    privacy: 'https://scoutwise.ai/legal/privacy/tr',
    terms: 'https://scoutwise.ai/legal/terms/tr',
  },
  iosTerms: 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/',
} as const;

export default function SignUpScreen() {
  const themed = useThemedStyles(getModuleTheme);
  const { styles, MUTED, JADE } = themed;

  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<RootStackParamList, 'SignUp'>>();
  const social = route.params?.social;
  const { setLang } = useLanguage();
  const [socialMode, setSocialMode] = useState<'link' | 'create'>('create');
  const linking = !!social && socialMode === 'link';
  const [socialBusy, setSocialBusy] = useState(false);
  const { t, i18n } = useTranslation();
  const lang = (i18n.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en';
  const privacyUrl = LEGAL_URLS[lang].privacy;
  const termsUrl =
    Platform.OS === 'ios' ? LEGAL_URLS.iosTerms : LEGAL_URLS[lang].terms;


  const [email, setEmail] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const passwordInput = useRef<TextInput>(null);
  const [password, setPassword] = useState('');

  const hasMin = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const pwValid = hasMin && hasLetter && hasNumber;

  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreeDataUsage, setAgreeDataUsage] = useState(false);
  const [dataUsageOpen, setDataUsageOpen] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isValid = useMemo(() => {
    return (
      (social ? (linking ? emailRegex.test(email) && password.length > 0 : true) : emailRegex.test(email) && pwValid) &&
      (linking || (agreePrivacy && agreeTerms && agreeDataUsage))
    );
  }, [email, password, pwValid, agreePrivacy, agreeTerms, agreeDataUsage, social, linking]);

  const goToLogin = () => navigation.replace('Login');

  const openUrl = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        Alert.alert(
          t('cannotOpenLink', 'Cannot open link'),
          t('cannotOpenLinkDesc', 'Your device cannot open this link right now.'),
        );
        return;
      }
      await Linking.openURL(url);
    } catch (e: any) {
      Alert.alert(
        t('cannotOpenLink', 'Cannot open link'),
        String(e?.message || t('tryAgain', 'Please try again.')),
      );
    }
  };

  const handleSubmit = async () => {
    if (!isValid || submitting || socialBusy) return;
    try {
      setError(null);
      setSubmitting(true);
      const referral = !linking && referralCode.trim()
        ? await validateReferralCode(referralCode).catch(() => { throw new Error(t('referralInvalid')); })
        : undefined;
      if (social) {
        const result = linking
          ? await linkSocialAccount(social.challenge, email.trim(), password, lang)
          : await registerSocialAccount({ challenge: social.challenge, dob: null,
              referralCode: referral?.code,
              country: 'Unknown', newsletter: false, uiLanguage: lang,
              privacyAccepted: agreePrivacy, termsAccepted: agreeTerms, dataUsageAccepted: agreeDataUsage });
        const user = await saveSocialSession(result);
        if (user.uiLanguage && user.uiLanguage !== lang) await setLang(user.uiLanguage);
        navigation.reset({ index: 0, routes: [{ name: 'App' }] });
        return;
      }
      await signUp({
        referralCode: referral?.code,
        email,
        password,
        dob: '',
        country: 'Unknown',
        plan: 'Free',
        favorite_players: [],
        newsletter: false,
      });
      await requestSignupCode(email);
      navigation.replace('Verification', {
        email,
        password,
        context: 'signup',
        referralCode: referral?.code,
      });
    } catch (e: any) {
      if (social && e instanceof SocialAuthError && e.status === 409) setSocialMode('link');
      setError(e?.message === t('referralInvalid') ? e.message : social ? t(e instanceof SocialAuthError && e.status === 409 ? 'socialUseExisting' : e instanceof SocialAuthError && e.status === 401 ? 'socialLinkFailed' : 'socialSignInFailed') : t('signupFailed', 'Sign up failed. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthPage testID="auth-signup" pitchFollowsContent>
      <View testID="auth-signup-card" style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>{social ? t('socialFinishTitle') : t('createAccount', 'Create your account')}</Text>
        {social && <Text style={styles.subtitle}>{t('socialFinishBody')}</Text>}

        {social && <View style={styles.socialModeSwitch}>
          {(['create', 'link'] as const).map(mode => <Pressable key={mode} testID={`auth-signup-mode-${mode}`}
            accessibilityRole="tab" accessibilityState={{ selected: mode === socialMode, disabled: submitting }}
            disabled={submitting} onPress={() => { setSocialMode(mode); setError(null); }}
            style={[styles.socialModeSegment, mode === socialMode && styles.socialModeSelected]}>
            <Text style={[styles.socialModeText, mode === socialMode && styles.socialModeSelectedText]}>
              {t(mode === 'create' ? 'socialNewAccountTab' : 'socialExistingAccountTab')}
            </Text>
          </Pressable>)}
        </View>}
        {social && !linking && <Text style={styles.socialAccountNote}>{t('socialExistingAccountNote')}</Text>}
        {(!social || linking) && <>
          {/* Email */}
          <View style={styles.fieldBlock}>
            <Text style={styles.label}>{t('email', 'E-mail')}</Text>
            <TextInput
              testID="auth-signup-email" accessibilityLabel={t('email', 'E-mail')}
              value={email}
              onChangeText={setEmail}
              placeholder={t('placeholderEmail', 'you@club.com')}
              placeholderTextColor={MUTED}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              contextMenuHidden={false}
              style={styles.input}
              returnKeyType="next"
              blurOnSubmit={false}
              onSubmitEditing={() => passwordInput.current?.focus()}
            />
          </View>

          {/* Password */}
          <View style={styles.fieldBlock}>
            <Text style={styles.label}>{t('password', 'Password')}</Text>

            <View style={styles.passwordRow}>
              <TextInput
                ref={passwordInput}
                testID="auth-signup-password" accessibilityLabel={t('password', 'Password')}
                value={password}
                onChangeText={setPassword}
                placeholder={t('placeholderPassword', '••••••••')}
                placeholderTextColor={MUTED}
                secureTextEntry={!showPassword} autoComplete={linking ? "current-password" : "new-password"}
                style={styles.passwordInput}
                returnKeyType="done"
                onSubmitEditing={Keyboard.dismiss}
              />
              <Pressable
                testID="auth-signup-toggle-password" onPress={() => setShowPassword(prev => !prev)}
                accessibilityRole="button" accessibilityLabel={t(showPassword ? 'authHidePassword' : 'authShowPassword')}
                style={styles.eyeButton}
              >
                {showPassword ? (
                  <EyeOff size={20} color={MUTED} />
                ) : (
                  <Eye size={20} color={MUTED} />
                )}
              </Pressable>
            </View>

            {linking && <Pressable accessibilityRole="link" disabled={submitting}
              onPress={() => navigation.navigate('ResetPassword')}
              style={({ pressed }) => [styles.socialForgotPassword, { opacity: pressed ? 0.7 : 1 }]}>
              <Text style={styles.socialForgotPasswordText}>{t('forgotPassword')}</Text>
            </Pressable>}
            {!social && <View style={styles.pwChecklist}>
              <PwRule ok={hasMin} text={t('pwAtLeast8', 'At least 8 characters')} />
              <PwRule
                ok={hasLetter}
                text={t('pwLetter', 'Contains a letter (A–Z or a–z)')}
              />
              <PwRule ok={hasNumber} text={t('pwNumber', 'Contains a number (0–9)')} />
            </View>}
          </View>
        </>}
        {!linking && <>
          <View style={styles.fieldBlock}>
            <Text style={styles.label}>{t('referralOptional')}</Text>
            <TextInput testID="auth-signup-referral" accessibilityLabel={t('referralOptional')} value={referralCode} onChangeText={setReferralCode}
              placeholder={t('referralPlaceholder')} placeholderTextColor={MUTED}
              autoCapitalize="characters" autoCorrect={false} maxLength={32}
              style={styles.input} returnKeyType="done" onSubmitEditing={Keyboard.dismiss} />
          </View>
          <View style={styles.consents}>
            {[
              { key: 'privacy', label: t('privacyPolicySignup', 'Privacy Policy'), checked: agreePrivacy, toggle: setAgreePrivacy,
                open: () => { void openUrl(privacyUrl); } },
              { key: 'terms', label: t('termsOfUseSignup', 'Terms of Service'), checked: agreeTerms, toggle: setAgreeTerms,
                open: () => { void openUrl(termsUrl); } },
              { key: 'data', label: t('dataUsageSignup', 'Data Usage'), checked: agreeDataUsage, toggle: setAgreeDataUsage,
                open: () => setDataUsageOpen(true) },
            ].map(consent => (
              <View key={consent.key} style={styles.consent}>
                <Pressable testID={`auth-signup-consent-${consent.key}`} accessibilityRole="checkbox"
                  accessibilityLabel={t('signupAgreePrefix') + consent.label + t('signupAgreeSuffix')}
                  accessibilityState={{ checked: consent.checked }} onPress={() => consent.toggle(!consent.checked)} style={styles.checkboxTarget}>
                  <View style={[styles.checkbox, consent.checked && styles.checked]}>
                    {consent.checked && <Check size={15} color={JADE} />}
                  </View>
                </Pressable>
                <Text style={styles.consentText}>
                  {t('signupAgreePrefix')}
                  <Text testID={`signup-${consent.key}-details`} style={styles.link} accessibilityRole="link" onPress={consent.open}>{consent.label}</Text>
                  {t('signupAgreeSuffix')}
                </Text>
              </View>
            ))}
          </View>
        </>}
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

        <Pressable
          testID="auth-signup-submit" accessibilityRole="button" onPress={handleSubmit}
          disabled={!isValid || submitting || socialBusy}
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              opacity: !isValid || submitting || socialBusy ? 0.6 : pressed ? 0.9 : 1,
            },
          ]}
        >
          {submitting ? (
            <ActivityIndicator color={JADE} />
          ) : (
            <Text style={styles.primaryBtnText}>{social ? t(linking ? 'socialLinkAndContinue' : 'socialCreateAndContinue') : t('signup', 'Sign up')}</Text>
          )}
        </Pressable>

        <Pressable
          testID="auth-signup-login" accessibilityRole="button" onPress={goToLogin}
          style={({ pressed }) => [styles.secondaryBtn, { opacity: pressed ? 0.85 : 1 }]}
        >
          <Text style={styles.secondaryBtnText}>
            {t('haveAccount', 'Already have an account?')}{' '}
            <Text style={styles.inlineAction}>
              {t('login', 'Log in')}
            </Text>
          </Text>
        </Pressable>
        {!social && <SocialAuthButtons appearance="compact" disabled={submitting} onBusyChange={setSocialBusy} />}
      </View>
      <DataUsageDialog visible={dataUsageOpen} onClose={() => setDataUsageOpen(false)} />
    </AuthPage>
  );
}

function PwRule({ ok, text }: { ok: boolean; text: string }) {
  const themed = useThemedStyles(getModuleTheme);
  const { styles, JADE, MUTED } = themed;

  return (
    <View style={styles.pwRuleRow}>
      <View style={[styles.pwRuleDot, { backgroundColor: ok ? JADE : MUTED }]} />
      <Text style={[styles.pwRuleText, { color: ok ? JADE : MUTED }]}>{text}</Text>
    </View>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const { CARD, CONTROL_LINE, JADE, LINE, MUTED, PANEL, SELECTED, TEXT } = colors;
  return {
    MUTED, JADE,
    styles: StyleSheet.create({
      ...authFormStyles(colors),
      socialAccountNote: { color: MUTED, fontSize: 13, lineHeight: 19, marginTop: 10 },
      socialForgotPassword: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center' },
      socialForgotPasswordText: { color: JADE, fontSize: 13, fontWeight: '600' },
      socialModeSwitch: { flexDirection: 'row', backgroundColor: CARD, borderWidth: 1, borderColor: LINE, marginTop: 10 },
      socialModeSegment: { flex: 1, minWidth: 0, minHeight: 44, paddingHorizontal: 8, paddingVertical: 8,
        alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderColor: 'transparent' },
      socialModeSelected: { backgroundColor: SELECTED, borderBottomColor: JADE },
      socialModeText: { color: MUTED, fontSize: 14, fontWeight: '600', textAlign: 'center' },
      socialModeSelectedText: { color: JADE },
      consents: { borderWidth: 1, borderColor: LINE, marginTop: 14, backgroundColor: CARD },
      consent: { flexDirection: 'row', alignItems: 'center', paddingRight: 10 },
      checkboxTarget: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
      checkbox: { width: 19, height: 19, borderWidth: 1, borderColor: CONTROL_LINE, alignItems: 'center', justifyContent: 'center' },
      checked: { backgroundColor: SELECTED, borderColor: JADE },
      consentText: { flex: 1, color: TEXT, fontSize: 13, lineHeight: 19, paddingVertical: 6 },
      link: { color: JADE, fontWeight: '600', textDecorationLine: 'underline' },

    }),
  };
});
