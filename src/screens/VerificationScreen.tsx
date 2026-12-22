import { useLanguage } from '@/context/LanguageProvider';
import { AuthPage, authFormStyles } from '@/components/AuthPage';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
// src/screens/VerificationScreen.tsx
import type { RouteProp } from '@react-navigation/native';
import { useNavigation,useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMemo,useState } from 'react';
import {
ActivityIndicator,
Pressable,
Text,
TextInput,
View,
} from 'react-native';

import { login,verifyResetCode,verifySignupCode } from '@/services/api';
import { RootStackParamList } from '@/types';
import { useTranslation } from 'react-i18next';


type Nav = NativeStackNavigationProp<RootStackParamList, 'Verification'>;
type Route = RouteProp<RootStackParamList, 'Verification'>;

export default function VerificationScreen() {
  const themed = useThemedStyles(getModuleTheme);
  const { styles, MUTED, JADE } = themed;

  const navigation = useNavigation<Nav>();

  const { params } = useRoute<Route>(); // { email, context: 'signup' | 'reset' }
  const { t } = useTranslation();
  const { lang } = useLanguage();

  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSixDigits = useMemo(() => /^\d{6}$/.test(code), [code]);

  const handleVerify = async () => {
    if (!isSixDigits || submitting) return;
    try {
      setError(null);
      setSubmitting(true);

      if (params.context === 'reset') {
        const verified = await verifyResetCode(params.email, code);
        navigation.replace('NewPassword', { email: params.email, resetToken: verified.resetToken });
      } else {
        await verifySignupCode(params.email, code, lang, params.referralCode);
        if (!params.password) {
          setError('Missing password for auto-login. Please log in once.');
          navigation.replace('Login');
          return;
        }
        await login({ email: params.email, password: params.password!});

        navigation.reset({
          index: 0,
          routes: [{ name: 'App' }],
        });
      }
    } catch (e: any) {
      setError(e?.message || t('verificationFailed', 'Verification failed. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    params.context === 'signup'
      ? t('verifyEmailTitle', 'Verify your email')
      : t('verifyResetTitle', 'Verify your reset request');

  const subtitle =
    params.context === 'signup' ? (
      <Text style={styles.subtitle}>
        {t('verifyEmailSubtitlePrefix', 'Enter the 6-digit code we sent to')}{' '}
        <Text style={{ fontWeight: '700' }}>{params.email}</Text>.
      </Text>
    ) : (
      <Text style={styles.subtitle}>
        {t('verifyResetSubtitlePrefix', 'Enter the 6-digit code sent to')}{' '}
        <Text style={{ fontWeight: '700' }}>{params.email}</Text>{' '}
        {t('verifyResetSubtitleSuffix', 'to continue resetting your password.')}
      </Text>
    );

  return (
    <AuthPage testID="auth-verify" back={{ label: t('backToLogin'), onPress: () => navigation.replace('Login') }}>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        {subtitle}

        <View style={styles.fieldBlock}>
          <Text style={styles.label}>{t('verificationCode', 'Verification code')}</Text>
          <TextInput
            testID="auth-verify-code" accessibilityLabel={t('verificationCode', 'Verification code')}
            value={code}
            onChangeText={(t_) => setCode(t_.replace(/\D/g, '').slice(0, 6))}
            placeholder={t('verificationCodePlaceholder', '123456')}
            placeholderTextColor={MUTED}
            keyboardType="number-pad" autoComplete="one-time-code"
            style={styles.input}
            maxLength={6}
          />
        </View>

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

        <Pressable
          testID="auth-verify-submit" accessibilityRole="button" onPress={handleVerify}
          disabled={!isSixDigits || submitting}
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              opacity: !isSixDigits || submitting ? 0.6 : pressed ? 0.9 : 1,
            },
          ]}
        >
          {submitting ? (
            <ActivityIndicator color={JADE} />
          ) : (
            <Text style={styles.primaryBtnText}>{t('verify', 'Verify')}</Text>
          )}
        </Pressable>
      </View>
    </AuthPage>
  );

}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => ({
  MUTED: colors.MUTED, JADE: colors.JADE,
  styles: authFormStyles(colors),
}));
