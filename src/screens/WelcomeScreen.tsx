import AuthPitchBackdrop from '@/components/AuthPitchBackdrop';
import ScoutWiseBrandMark from '@/components/ScoutWiseBrandMark';
import SocialAuthButtons from '@/components/SocialAuthButtons';
import ThemeToggle from '@/components/ThemeToggle';
import { useLanguage } from '@/context/LanguageProvider';
import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import type { RootStackParamList } from '@/types';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Check, ChevronDown } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Welcome'>;

export default function WelcomeScreen() {
  const { styles, JADE, MUTED } = useThemedStyles(getModuleTheme);
  const navigation = useNavigation<Nav>();
  const { lang, setLang } = useLanguage();
  const { t } = useTranslation();
  const [langOpen, setLangOpen] = useState(false);

  useEffect(() => { if (!lang) void setLang('en'); }, [lang, setLang]);

  return (
    <SafeAreaView style={styles.safe} testID="auth-welcome">
      <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <ThemeToggle compact />
          <Pressable testID="auth-language-menu" accessibilityRole="button" accessibilityLabel={t('language')}
            accessibilityState={{ expanded: langOpen }} onPress={() => setLangOpen(open => !open)}
            style={({ pressed }) => [styles.langButton, langOpen && styles.selected, pressed && styles.pressed]}>
            <Text style={styles.langLabel}>{lang === 'tr' ? 'Türkçe' : 'English'}</Text>
            <ChevronDown size={15} color={MUTED} />
          </Pressable>
        </View>

        <View style={styles.workspace}>
          <AuthPitchBackdrop testIDPrefix="welcome" />
          <View style={styles.content}>
            <View style={styles.brand}>
              <ScoutWiseBrandMark style={styles.mark} />
              <Text accessibilityRole="header" style={styles.appName}>Scout<Text style={styles.brandAccent}>Wise</Text></Text>
              <Text style={styles.tagline}>{t('navigationTagline')}</Text>
            </View>

            <View style={styles.actions}>
              <Pressable testID="auth-continue-email" accessibilityRole="button"
                onPress={() => { setLangOpen(false); navigation.navigate('Login'); }}
                style={({ pressed }) => [styles.emailButton, pressed && styles.pressed]}>
                <Text style={styles.emailLabel}>{t('continueWithEmail')}</Text>
              </Pressable>
              <SocialAuthButtons appearance="welcome" />
            </View>
          </View>
        </View>

        {langOpen && <View pointerEvents="box-none" style={styles.languageOverlay}>
          <View pointerEvents="box-none" style={styles.menuAnchor}>
            <View style={styles.langMenu}>
              {(['tr', 'en'] as const).map(value => (
                <Pressable key={value} testID={`auth-language-${value}`} accessibilityRole="radio"
                  accessibilityState={{ checked: lang === value }}
                  onPress={() => { void setLang(value); setLangOpen(false); }}
                  style={({ pressed }) => [styles.langOption, lang === value && styles.selected, pressed && styles.pressed]}>
                  <Text style={styles.langLabel}>{value === 'tr' ? 'Türkçe' : 'English'}</Text>
                  {lang === value && <Check size={16} color={JADE} />}
                </Pressable>
              ))}
            </View>
          </View>
        </View>}
      </ScrollView>
    </SafeAreaView>
  );
}

const getModuleTheme = createThemedStyles(({ BG, JADE, LINE, MUTED, PANEL, SELECTED, TEXT }: ThemeColors) => ({
  JADE, MUTED,
  styles: StyleSheet.create({
    safe: { flex: 1, backgroundColor: BG },
    wrap: { flexGrow: 1, alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
    header: { width: '88%', maxWidth: 400, minHeight: 46, flexDirection: 'row',
      alignItems: 'center', justifyContent: 'space-between', gap: 12 },
    langButton: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44,
      paddingHorizontal: 12, backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
    langLabel: { color: TEXT, fontSize: 13, fontWeight: '600' },
    languageOverlay: { position: 'absolute', top: 58, left: 0, right: 0, zIndex: 2 },
    menuAnchor: { width: '88%', maxWidth: 400, alignSelf: 'center', alignItems: 'flex-end' },
    langMenu: { width: 152, backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
    langOption: { minHeight: 46, paddingVertical: 8, paddingHorizontal: 12, flexDirection: 'row',
      alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    selected: { backgroundColor: SELECTED },
    workspace: { flexGrow: 1, width: '100%', alignItems: 'center', justifyContent: 'center', paddingVertical: 38 },
    content: { width: '80%', maxWidth: 370, gap: 19 },
    brand: { alignItems: 'center' },
    mark: { width: 66, height: 66, marginBottom: 7 },
    appName: { color: TEXT, fontSize: 38, fontWeight: '700', letterSpacing: -1.2, textAlign: 'center' },
    brandAccent: { color: JADE },
    tagline: { color: MUTED, fontSize: 14, lineHeight: 21, marginTop: 3, textAlign: 'center' },
    actions: { width: '100%', padding: 14, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    emailButton: { minHeight: 52, paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center',
      justifyContent: 'center', backgroundColor: SELECTED, borderWidth: 1, borderColor: JADE },
    emailLabel: { color: JADE, fontSize: 15, fontWeight: '700', textAlign: 'center' },
    pressed: { opacity: 0.8 },
  }),
}));
