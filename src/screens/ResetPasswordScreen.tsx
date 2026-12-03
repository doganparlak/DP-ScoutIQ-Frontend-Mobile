import { AuthPage, authFormStyles } from '@/components/AuthPage';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMemo,useState } from 'react';
import {
ActivityIndicator,
Pressable,
StyleSheet,
Text,
TextInput,
View
} from 'react-native';

import { requestPasswordReset } from '@/services/api';
import { RootStackParamList } from '@/types';
import { useTranslation } from 'react-i18next';


type Nav = NativeStackNavigationProp<RootStackParamList, 'ResetPassword'>;
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ResetPasswordScreen() {
  const themed = useThemedStyles(getModuleTheme);
  const { styles, MUTED, JADE } = themed;

  const navigation = useNavigation<Nav>();

  const { t } = useTranslation();

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isValid = useMemo(() => emailRegex.test(email), [email]);

  const handleSend = async () => {
    if (!isValid || submitting) return;
    try {
      setError(null);
      setSubmitting(true);
      await requestPasswordReset(email);
      setSent(true);
      navigation.replace('Verification', { email, context: 'reset' });
    } catch {
      setError(t('resetFailed', 'We couldn’t start the reset process. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const goToLogin = () => navigation.replace('Login');

  return (
    <AuthPage testID="auth-reset" back={{ label: t('authBack'), onPress: () => navigation.goBack() }}>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>{t('resetTitle', 'Reset your password')}</Text>
        <Text style={styles.subtitle}>
          {t(
            'resetSubtitle',
            "Enter your email address. We’ll send a verification code to your inbox to reset your password."
          )}
        </Text>

        <View style={styles.fieldBlock}>
          <Text style={styles.label}>{t('email', 'E-mail')}</Text>
          <TextInput
            testID="auth-reset-email" accessibilityLabel={t('email', 'E-mail')}
            value={email}
            onChangeText={setEmail}
            placeholder={t('placeholderEmail', 'you@club.com')}
            placeholderTextColor={MUTED}
            keyboardType="email-address" autoCorrect={false} autoComplete="email"
            autoCapitalize="none"
            style={styles.input}
            returnKeyType="done"
            onSubmitEditing={handleSend}
          />
        </View>

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

        {!sent ? (
          <Pressable
            testID="auth-reset-submit" accessibilityRole="button" onPress={handleSend}
            disabled={!isValid || submitting}
            style={({ pressed }) => [
              styles.primaryBtn,
              {
                opacity: !isValid || submitting ? 0.6 : pressed ? 0.9 : 1,
              },
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={JADE} />
            ) : (
              <Text style={styles.primaryBtnText}>
                {t('sendResetCode', 'Send reset code')}
              </Text>
            )}
          </Pressable>
        ) : (
          <>
            <View style={styles.successBox}>
              <Text style={styles.successTitle}>{t('codeSent', 'Code sent')}</Text>
              <Text style={styles.successText}>
                {t(
                  'codeSentDesc',
                  'If an account exists for {{email}}, a verification code has been sent. Please check your inbox and spam folder.',
                  { email }
                )}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button" onPress={goToLogin}
              style={({ pressed }) => [
                styles.secondaryBtn,
                { opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={styles.secondaryBtnText}>
                {t('backToLogin', 'Back to Login')}
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </AuthPage>
  );

}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => ({
  MUTED: colors.MUTED, JADE: colors.JADE,
  styles: StyleSheet.create({
    ...authFormStyles(colors),
    successBox: { backgroundColor: colors.SELECTED, borderWidth: 1, borderColor: colors.LINE, marginTop: 14, padding: 12 },
    successTitle: { color: colors.JADE, fontWeight: '700', marginBottom: 4 },
    successText: { color: colors.TEXT, lineHeight: 20 },
  }),
}));
