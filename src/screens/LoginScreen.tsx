import SocialAuthButtons from '@/components/SocialAuthButtons';
import { AuthPage, authFormStyles } from '@/components/AuthPage';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
// src/screens/LoginScreen.tsx
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Eye,EyeOff } from 'lucide-react-native';
import { useMemo,useRef,useState } from 'react';
import {
ActivityIndicator,
Pressable,
StyleSheet,
Text,
TextInput,
View
} from 'react-native';

import { useLanguage } from '@/context/LanguageProvider';
import { login } from '@/services/api';
import { RootStackParamList } from '@/types';
import { useTranslation } from 'react-i18next';


type Nav = NativeStackNavigationProp<RootStackParamList, 'Login'>;
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {

  const themed = useThemedStyles(getModuleTheme);
  const { styles, MUTED, JADE } = themed;

  const navigation = useNavigation<Nav>();
  const { lang, setLang } = useLanguage();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const passwordInput = useRef<TextInput>(null);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [socialBusy, setSocialBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isValid = useMemo(
    () => emailRegex.test(email) && password.length >= 8,
    [email, password]
  );

  const handleForgotPassword = () => navigation.navigate('ResetPassword');
  const goToSignUp = () => navigation.navigate('SignUp');

  const handleLogin = async () => {
    if (!isValid || submitting || socialBusy) return;
    try {
      setError(null);
      setSubmitting(true);

      const { user } = await login({ email, password, uiLanguage: lang });

      if (user?.uiLanguage && user.uiLanguage !== lang) {
        await setLang(user.uiLanguage);
      }

      await AsyncStorage.removeItem('reachout_sent_this_login').catch(() => {});

      navigation.reset({ index: 0, routes: [{ name: 'App' }] });
    } catch {
      setError(t('loginFailed', 'Log in failed. Please check your credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthPage testID="auth-login" back={{ label: t('authBackToWelcome'), onPress: () => navigation.popTo('Welcome') }}>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>{t('login', 'Log in')}</Text>

        <View style={styles.fieldBlock}>
          <Text style={styles.label}>{t('email', 'E-mail')}</Text>
          <TextInput
            testID="auth-login-email" accessibilityLabel={t('email', 'E-mail')}
            value={email}
            onChangeText={setEmail}
            placeholder={t('placeholderEmail', 'you@club.com')}
            placeholderTextColor={MUTED}
            keyboardType="email-address" autoCorrect={false} autoComplete="email"
            autoCapitalize="none"
            style={styles.input}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => passwordInput.current?.focus()}
          />
        </View>

        <View style={styles.fieldBlock}>
          <Text style={styles.label}>{t('password', 'Password')}</Text>
          <View style={styles.passwordRow}>
            <TextInput
              ref={passwordInput}
              testID="auth-login-password" accessibilityLabel={t('password', 'Password')}
              value={password}
              onChangeText={setPassword}
              placeholder={t('placeholderPassword', '••••••••')}
              placeholderTextColor={MUTED}
              secureTextEntry={!showPassword} autoComplete="current-password"
              style={styles.passwordInput}
              returnKeyType="done"
              onSubmitEditing={handleLogin}
            />
            <Pressable
              testID="auth-login-toggle-password" onPress={() => setShowPassword(prev => !prev)}
              accessibilityRole="button" accessibilityLabel={t(showPassword ? 'authHidePassword' : 'authShowPassword')}
              style={styles.eyeButton}
            >
              {showPassword ? <EyeOff size={20} color={MUTED} /> : <Eye size={20} color={MUTED} />}
            </Pressable>
          </View>
        </View>

        <Pressable
          testID="auth-forgot-password" accessibilityRole="link" onPress={handleForgotPassword}
          style={({ pressed }) => [styles.forgot, pressed && { opacity: 0.8 }]}
        >
          <Text style={styles.forgotLink}>
            {t('forgotPassword', 'Did you forget your password?')}
          </Text>
        </Pressable>

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

        <Pressable
          testID="auth-login-submit" accessibilityRole="button" onPress={handleLogin}
          disabled={!isValid || submitting || socialBusy}
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              opacity: !isValid || submitting || socialBusy ? 0.6 : pressed ? 0.9 : 1,
            },
          ]}
        >
          {submitting ? <ActivityIndicator color={JADE} /> : <Text style={styles.primaryBtnText}>{t('login', 'Log in')}</Text>}
        </Pressable>

        <Pressable
          testID="auth-create-account" accessibilityRole="button" onPress={goToSignUp}
          style={({ pressed }) => [styles.secondaryBtn, { opacity: pressed ? 0.85 : 1 }]}
        >
          <Text style={styles.secondaryBtnText}>
            {t('noAccount', 'Don’t have an account yet?')}{' '}
            <Text style={styles.inlineAction}>{t('signup', 'Sign up')}</Text>
          </Text>
        </Pressable>
        <SocialAuthButtons appearance="compact" disabled={submitting} onBusyChange={setSocialBusy} />
      </View>
    </AuthPage>
  );

}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => ({
  MUTED: colors.MUTED, JADE: colors.JADE,
  styles: StyleSheet.create({
    ...authFormStyles(colors),
    forgot: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', marginTop: 2 },
    forgotLink: { color: colors.JADE, fontSize: 13, fontWeight: '600' },
  }),
}));
