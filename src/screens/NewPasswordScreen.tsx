import { AuthPage, authFormStyles } from '@/components/AuthPage';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import type { RouteProp } from '@react-navigation/native';
import { useNavigation,useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Eye,EyeOff } from 'lucide-react-native';
import { useMemo,useRef,useState } from 'react';
import {
ActivityIndicator,
Pressable,
Text,
TextInput,
View
} from 'react-native';

import { setNewPassword } from '@/services/api';
import { RootStackParamList } from '@/types';
import { useTranslation } from 'react-i18next';


type Nav = NativeStackNavigationProp<RootStackParamList, 'NewPassword'>;
type Route = RouteProp<RootStackParamList, 'NewPassword'>;

export default function NewPasswordScreen() {
  const themed = useThemedStyles(getModuleTheme);
  const { styles, MUTED, JADE } = themed;

  const navigation = useNavigation<Nav>();

  const { params } = useRoute<Route>(); // { email }
  const email = params.email;
  const { t } = useTranslation();

  const confirmationInput = useRef<TextInput>(null);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Same rules as SignUp:
  const hasMin = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const pwValid = hasMin && hasLetter && hasNumber;
  const match = password.length > 0 && password === again;
  const isValid = useMemo(() => pwValid && match, [pwValid, match]);

  const handleSave = async () => {
    if (!isValid || submitting) return;
    try {
      setError(null);
      setSubmitting(true);
      await setNewPassword({ email, new_password: password, resetToken: params.resetToken });
      navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    } catch (e: any) {
      setError(
        e?.message || t('setNewPwFailed', 'Could not set your new password. Please try again.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthPage testID="auth-new-password" back={{ label: t('backToLogin'), onPress: () => navigation.replace('Login') }}>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>{t('newPwTitle', 'Create a new password')}</Text>
        <Text style={styles.subtitle}>
          {t('newPwSubtitle', 'Set a new password for {{email}}.', { email })}
        </Text>

        {/* New password */}
        <View style={styles.fieldBlock}>
          <Text style={styles.label}>{t('newPassword', 'New password')}</Text>
          <View style={styles.passwordRow}>
            <TextInput
              testID="auth-new-password-password" accessibilityLabel={t('newPassword', 'New password')}
              value={password}
              onChangeText={setPassword}
              placeholder={t('placeholderPassword', '••••••••')}
              placeholderTextColor={MUTED}
              secureTextEntry={!showPassword} autoComplete="new-password"
              style={styles.passwordInput}
              returnKeyType="next"
              blurOnSubmit={false}
              onSubmitEditing={() => confirmationInput.current?.focus()}
            />
            <Pressable
              testID="auth-new-password-toggle-password" onPress={() => setShowPassword(prev => !prev)}
              accessibilityRole="button" accessibilityLabel={t(showPassword ? 'authHidePassword' : 'authShowPassword')}
              style={styles.eyeButton}
            >
              {showPassword ? <EyeOff size={20} color={MUTED} /> : <Eye size={20} color={MUTED} />}
            </Pressable>
          </View>
          {/* Always-visible checklist (same format as SignUp) */}
          <View style={styles.pwChecklist}>
            <PwRule ok={hasMin} text={t('pwAtLeast8', 'At least 8 characters')} />
            <PwRule ok={hasLetter} text={t('pwLetter', 'Contains a letter (A–Z or a–z)')} />
            <PwRule ok={hasNumber} text={t('pwNumber', 'Contains a number (0–9)')} />
          </View>
        </View>

        {/* Confirm */}
        <View style={styles.fieldBlock}>
          <Text style={styles.label}>{t('reenterNewPassword', 'Re-enter new password')}</Text>
          <TextInput
            ref={confirmationInput}
            testID="auth-new-password-confirmation" accessibilityLabel={t('reenterNewPassword', 'Re-enter new password')}
            value={again}
            onChangeText={setAgain}
            placeholder={t('placeholderPassword', '••••••••')}
            placeholderTextColor={MUTED}
            secureTextEntry
            style={styles.input}
            returnKeyType="done"
            onSubmitEditing={handleSave}
          />
        </View>

        {password && again && !match ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {t('passwordsNoMatch', 'Passwords do not match.')}
          </Text>
        ) : null}

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

        <Pressable
          testID="auth-new-password-submit" accessibilityRole="button" onPress={handleSave}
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
              {t('savePassword', 'Save password')}
            </Text>
          )}
        </Pressable>
      </View>
    </AuthPage>
  );
}

function PwRule({ ok, text }: { ok: boolean; text: string }) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, JADE, MUTED} = themed;

  return (
    <View style={styles.pwRuleRow}>
      <View style={[styles.pwRuleDot, { backgroundColor: ok ? JADE : MUTED }]} />
      <Text style={[styles.pwRuleText, { color: ok ? JADE : MUTED }]}>{text}</Text>
    </View>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => ({
  MUTED: colors.MUTED, JADE: colors.JADE,
  styles: authFormStyles(colors),
}));
