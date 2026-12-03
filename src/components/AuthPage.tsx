import AuthPitchBackdrop from '@/components/AuthPitchBackdrop';
import ScoutWiseBrandMark from '@/components/ScoutWiseBrandMark';
import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import { ArrowLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type BackAction = { label: string; onPress: () => void };

export function AuthPage({ children, testID, back, pitchFollowsContent = false }: {
  children: ReactNode;
  testID: string;
  back?: BackAction;
  pitchFollowsContent?: boolean;
}) {
  const { styles, JADE } = useThemedStyles(getPageTheme);
  return (
    <SafeAreaView style={styles.safe} testID={testID}>
      <KeyboardAvoidingView style={styles.flex} enabled={Platform.OS === 'android'} behavior="height">
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <View style={styles.brand}>
              <ScoutWiseBrandMark style={styles.mark} />
              <Text style={styles.wordmark}>Scout<Text style={styles.brandAccent}>Wise</Text></Text>
            </View>
          </View>
        </View>
        <View style={styles.flex}>
          {!pitchFollowsContent && <AuthPitchBackdrop testIDPrefix={testID} />}
          <ScrollView testID={`${testID}-scroll`} style={styles.flex}
            contentContainerStyle={[styles.scroll, pitchFollowsContent && styles.scrollWithPitch]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}>
            {pitchFollowsContent && <AuthPitchBackdrop testIDPrefix={testID} />}
            <View style={styles.content}>
              {back && <Pressable testID={`${testID}-back`} accessibilityRole="button" onPress={back.onPress}
                style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
                <ArrowLeft size={16} color={JADE} />
                <Text style={styles.backText}>{back.label}</Text>
              </Pressable>}
              {children}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const getPageTheme = createThemedStyles(({ BG, JADE, LINE, RAIL, TEXT }: ThemeColors) => ({
  JADE,
  styles: StyleSheet.create({
    safe: { flex: 1, backgroundColor: BG },
    flex: { flex: 1 },
    header: { backgroundColor: RAIL, borderBottomWidth: 1, borderColor: LINE, zIndex: 2, paddingHorizontal: 20 },
    headerContent: { width: '100%', maxWidth: 460, alignSelf: 'center', flexDirection: 'row', alignItems: 'center',
      justifyContent: 'space-between', minHeight: 60, gap: 8, paddingVertical: 8 },
    brand: { flexDirection: 'row', flexShrink: 1, alignItems: 'center', gap: 8 },
    mark: { width: 30, height: 30 },
    wordmark: { color: TEXT, fontSize: 20, fontWeight: '700', flexShrink: 1 },
    brandAccent: { color: JADE },
    scroll: { flexGrow: 1, justifyContent: 'center', paddingTop: 32, paddingBottom: 32 },
    scrollWithPitch: { paddingTop: 42, paddingBottom: 38 },
    content: { width: '84%', maxWidth: 400, alignSelf: 'center' },
    back: { minHeight: 44, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
    backText: { color: JADE, fontSize: 13, fontWeight: '600' },
    pressed: { opacity: 0.75 },
  }),
}));

export function authFormStyles({ CARD, CONTROL_LINE, DANGER, JADE, LINE, MUTED, PANEL, SELECTED, TEXT }: ThemeColors) {
  const field = { minHeight: 48, backgroundColor: CARD, borderColor: CONTROL_LINE, borderWidth: 1 };
  return StyleSheet.create({
    card: { padding: 16, backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
    title: { color: TEXT, fontSize: 23, fontWeight: '700', marginBottom: 4 },
    subtitle: { color: MUTED, fontSize: 14, lineHeight: 21, marginTop: 2, marginBottom: 8 },
    fieldBlock: { marginTop: 14 },
    label: { color: TEXT, fontSize: 14, fontWeight: '600', marginBottom: 6 },
    input: { ...field, color: TEXT, fontSize: 16, paddingHorizontal: 12, paddingVertical: 10 },
    passwordRow: { ...field, flexDirection: 'row', alignItems: 'center' },
    passwordInput: { flex: 1, minWidth: 0, minHeight: 46, paddingHorizontal: 12, paddingVertical: 10, color: TEXT, fontSize: 16 },
    eyeButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    pwChecklist: { marginTop: 9, gap: 5 },
    pwRuleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    pwRuleDot: { width: 6, height: 6 },
    pwRuleText: { fontSize: 12, lineHeight: 17, flexShrink: 1 },
    error: { color: DANGER, fontSize: 13, lineHeight: 19, marginTop: 12, fontWeight: '600' },
    primaryBtn: { marginTop: 16, minHeight: 48, paddingHorizontal: 10, paddingVertical: 9,
      alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: JADE, backgroundColor: SELECTED },
    primaryBtnText: { color: JADE, fontWeight: '700', fontSize: 15, textAlign: 'center' },
    secondaryBtn: { marginTop: 10, minHeight: 44, paddingHorizontal: 8, paddingVertical: 8,
      borderWidth: 1, borderColor: LINE, alignItems: 'center', justifyContent: 'center' },
    secondaryBtnText: { color: TEXT, fontSize: 13, lineHeight: 19, textAlign: 'center' },
    inlineAction: { color: JADE, fontWeight: '700' },
  });
}
