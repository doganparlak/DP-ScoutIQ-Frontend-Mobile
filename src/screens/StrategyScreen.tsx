import { createThemedStyles, useThemedStyles } from '@/theme';
// src/screens/StrategyScreen.tsx
import { DataUsageDialog } from '@/components/DataUsage';
import StrategyCard from '@/components/StrategyCard';
import { ProGuidedScrollView,TutorialHint,TutorialPageGuide,useProPageGuide,useTutorial } from '@/components/Tutorial';
import { getMe,updateConsent } from '@/services/api';
import { canUseChat } from '@/utils/chatAccess';
import { ArrowLeft } from 'lucide-react-native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useFocusEffect,useNavigation } from '@react-navigation/native';
import * as React from 'react';
import {
Keyboard,
KeyboardAvoidingView,
Platform,
Pressable,
ScrollView,
StyleSheet,
Text,
TouchableWithoutFeedback,
View,
} from 'react-native';

import type { MainTabsParamList } from '@/types';
import { useTranslation } from 'react-i18next';

type Nav = BottomTabNavigationProp<MainTabsParamList, 'Strategy'>;

const ANDROID_SET_STRATEGY_TUTORIAL_SCROLL = 0;

export default function StrategyScreen() {
  const themed = useThemedStyles(getModuleTheme);
  const { styles, JADE } = themed;

  const navigation = useNavigation<Nav>();
  const { t } = useTranslation();
  const tutorial = useTutorial();
  useProPageGuide('proStrategy');
  const isScoutWiseTutorial = tutorial.active && tutorial.stage === 'scoutwise';
  const tutorialStrategy = t(
    'tutorialStrategyPresetText',
    'We play in a 4-3-3 formation with pressing high on the pitch when out of possession.',
  );
  const scrollRef = React.useRef<ScrollView | null>(null);
  const tutorialPreviewWasActive = React.useRef(false);

  const [dataUsageOpen, setDataUsageOpen] = React.useState(false);
  const [aiConsent, setAiConsent] = React.useState(false);
  const [loadingConsent, setLoadingConsent] = React.useState(true);
  const [savingConsent, setSavingConsent] = React.useState(false);

  const loadConsent = React.useCallback(async () => {
    try {
      setLoadingConsent(true);
      const me = await getMe();
      setAiConsent(!!me.consent);
    } finally {
      setLoadingConsent(false);
    }
  }, []);

  React.useEffect(() => {
    void loadConsent().catch(() => {});
  }, [loadConsent]);

  React.useEffect(() => {
    const previewActive = tutorial.active && tutorial.activePage === 'pro';
    if (previewActive) {
      tutorialPreviewWasActive.current = true;
      return;
    }
    if (!tutorialPreviewWasActive.current) return;
    tutorialPreviewWasActive.current = false;
    getMe().then(me => {
      if (!canUseChat(me)) {
        (navigation as any).navigate('ProHome');
      }
    }).catch(() => (navigation as any).navigate('ProHome'));
  }, [navigation, tutorial.active, tutorial.activePage]);

  React.useEffect(() => {
    if (tutorial.active && tutorial.activePage === 'pro' && tutorial.activeFrame === 1) {
      (navigation as any).navigate('ProHome');
    }
  }, [navigation, tutorial.active, tutorial.activeFrame, tutorial.activePage]);

  React.useEffect(() => {
    if (
      Platform.OS !== 'android' ||
      !isScoutWiseTutorial ||
      tutorial.scoutWiseStep !== 'setStrategy'
    ) {
      return;
    }

    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({ y: ANDROID_SET_STRATEGY_TUTORIAL_SCROLL, animated: true });
    }, 120);

    return () => clearTimeout(timer);
  }, [isScoutWiseTutorial, tutorial.scoutWiseStep]);

  React.useEffect(() => {
    if (!isScoutWiseTutorial || tutorial.scoutWiseStep !== 'returnToPro') return;

    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 120);

    return () => clearTimeout(timer);
  }, [isScoutWiseTutorial, tutorial.scoutWiseStep]);

  useFocusEffect(
    React.useCallback(() => {
      void loadConsent().catch(() => {});
    }, [loadConsent])
  );

  const handleConsentToggle = async () => {
    if (aiConsent || savingConsent) return;

    try {
      setSavingConsent(true);
      const updated = await updateConsent(true);
      setAiConsent(!!updated.consent);
    } catch (e: any) {
      console.log('CONSENT SAVE ERROR:', e?.message ?? e);
    } finally {
      setSavingConsent(false);
    }
  };

  const handleStart = () => {
    if (isScoutWiseTutorial && tutorial.scoutWiseStep === 'returnToPro') {
      tutorial.completeTutorial();
    }
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.getParent()?.navigate('Chat', { screen: 'ProHome' } as never);
  };

  const buttonsDisabled = tutorial.active ? false : loadingConsent || savingConsent || !aiConsent;
  const showConsentUI = !tutorial.active && !loadingConsent && !savingConsent && !aiConsent;

  const returnDisabled = isScoutWiseTutorial && tutorial.scoutWiseStep !== 'returnToPro';
  const returnToWorkspace = (
    <Pressable testID="strategy-workspace-return" accessibilityRole="button"
      accessibilityState={{ disabled: returnDisabled }} disabled={returnDisabled} onPress={handleStart}
      style={({ pressed }) => [styles.returnLink, returnDisabled && styles.disabled, pressed && styles.returnPressed]}>
      <ArrowLeft size={17} strokeWidth={1.7} color={JADE} />
      <Text style={styles.returnLabel}>{t('backToProWorkspace', 'Return to Workspace')}</Text>
    </Pressable>
  );

  return (
    <KeyboardAvoidingView
      style={styles.wrap}
      behavior="padding"
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <TouchableWithoutFeedback
        onPress={Keyboard.dismiss}
        accessible={false}
        disabled={Platform.OS === 'android' && isScoutWiseTutorial}
      >
        <View style={styles.wrap}>
          <ProGuidedScrollView
            ref={scrollRef}
            contentContainerStyle={styles.screenContent}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.page}>
              {!isScoutWiseTutorial && returnToWorkspace}
              <TutorialPageGuide page="proStrategy" onShow={() => scrollRef.current?.scrollTo({ y: 0, animated: true })} />
              <TutorialHint
                visible={isScoutWiseTutorial && tutorial.scoutWiseStep === 'setStrategy'}
                title={t('tutorialSetStrategyTitle', 'Set your strategy')}
                body={t(
                  'tutorialSetStrategyBody',
                  'Your strategy and scouting philosophy give ScoutWise your perspective to consider in every response.',
                )}
                targetLabel={t('tutorialPressSetStrategy', 'Press Set Strategy')}
                arrow="none"
                onSkipAll={() => {
                  tutorial.skipTutorial();
                  navigation.getParent()?.navigate('Strategy' as never);
                }}
              />

              <StrategyCard
                disabled={isScoutWiseTutorial ? false : buttonsDisabled}
                setButtonDisabled={isScoutWiseTutorial && tutorial.scoutWiseStep !== 'setStrategy'}
                tutorialPresetText={isScoutWiseTutorial ? tutorialStrategy : undefined}
                textEditingDisabled={isScoutWiseTutorial}
                allowParentScrollThroughInput={Platform.OS === 'android' && isScoutWiseTutorial}
                onSaved={() => {
                  if (isScoutWiseTutorial && tutorial.scoutWiseStep === 'setStrategy') {
                    tutorial.setScoutWiseStep('returnToPro');
                  }
                }}
              />

              {showConsentUI && (
                <View style={styles.consentCard}>
                  <Pressable
                    onPress={handleConsentToggle}
                    disabled={savingConsent}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: aiConsent, disabled: savingConsent }}
                    style={styles.checkboxRow}
                  >
                    <View style={[styles.checkbox, aiConsent && styles.checkboxChecked]}>
                      {aiConsent ? <Text style={styles.checkmark}>✓</Text> : null}
                    </View>

                    <Text style={styles.checkboxText}>
                      {t('aiConsentPrefix')}
                      <Text style={styles.link} onPress={() => setDataUsageOpen(true)}>
                        {t('dataUsageSignup', 'Data Usage')}
                      </Text>
                      {t('aiConsentSuffix', ' before continuing.')}
                    </Text>
                  </Pressable>
                </View>
              )}

              {isScoutWiseTutorial && returnToWorkspace}

              <TutorialHint
                visible={isScoutWiseTutorial && tutorial.scoutWiseStep === 'returnToPro'}
                title={t('tutorialStartChatTitle', 'Return to your workspace')}
                body={t('tutorialStartChatBody', 'Return to ScoutWise Pro and continue your work with this strategy.')}
                targetLabel={t('tutorialPressStartChatting', 'Press Return to Workspace')}
                onSkipAll={() => {
                  tutorial.skipTutorial();
                  navigation.getParent()?.navigate('Strategy' as never);
                }}
                arrow="up"
              />

              {showConsentUI && (
                <Text style={styles.aiDisclosureText}>
                  {t(
                    'aiDisclosureInline',
                    'By continuing, you confirm that your chat messages, strategy inputs, and search queries will be sent to OpenAI to generate AI responses.'
                  )}
                </Text>
              )}

              {buttonsDisabled && !loadingConsent && (
                <Text style={styles.hintText}>{t('consentRequiredHint', 'Please accept data usage to enable strategy and chat.')}</Text>
              )}
            </View>
          </ProGuidedScrollView>

          <DataUsageDialog visible={dataUsageOpen} onClose={() => setDataUsageOpen(false)} />
        </View>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}


const getModuleTheme = createThemedStyles(({ BG, JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT }) => ({
  JADE,
  styles: StyleSheet.create({
    wrap: { flex: 1, backgroundColor: BG },
    screenContent: { paddingHorizontal: 16, paddingTop: 7, paddingBottom: 32 },
    page: { width: '100%', maxWidth: 680, alignSelf: 'center', gap: 12 },
    aiDisclosureText: { color: MUTED, fontSize: 13, lineHeight: 19 },
    consentCard: { padding: 14, backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
    checkboxRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, minHeight: 44 },
    checkbox: { width: 22, height: 22, borderRadius: 2, borderWidth: 1, borderColor: JADE, alignItems: 'center', justifyContent: 'center' },
    checkboxChecked: { backgroundColor: SELECTED },
    checkmark: { color: JADE, fontSize: 14, fontWeight: '700' },
    checkboxText: { flex: 1, color: TEXT, fontSize: 13, lineHeight: 20 },
    link: { color: JADE, fontWeight: '600', textDecorationLine: 'underline' },
    returnLink: { alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7, paddingRight: 8, paddingVertical: 6 },
    returnPressed: { backgroundColor: SELECTED },
    disabled: { opacity: 0.45 },
    returnLabel: { color: JADE, fontSize: 13, fontWeight: '600', flexShrink: 1 },
    hintText: { color: MUTED, fontSize: 13 },


  }),
}));
