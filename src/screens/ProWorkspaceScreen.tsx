import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';

import ProAIConsentCard from '@/components/ProAIConsentCard';
import ChatAccessModal from '@/components/ChatAccessModal';
import ProDirectPlayerSearch from '@/components/ProDirectPlayerSearch';
import ProWorkspaceWelcome,{ type ProWorkspaceMode } from '@/components/ProWorkspaceWelcome';
import { ProGuidedScrollView,useProPageGuide,useTutorial } from '@/components/Tutorial';
import { canUseChat,isChatCreditPlan } from '@/utils/chatAccess';
import { useFocusEffect,useNavigation } from '@react-navigation/native';
import { ArrowLeft } from 'lucide-react-native';
import * as React from 'react';
import {
Alert,
Keyboard,
KeyboardAvoidingView,
Platform,
StyleSheet,
Text,
TouchableOpacity,
View
} from 'react-native';

import { getMe,healthcheck,updateConsent,type Profile } from '@/services/api';

import { getSessionId,loadStrategy } from '@/storage';
import { useTranslation } from 'react-i18next';


const { useState, useEffect, useRef } = React;

export default function ProWorkspaceScreen() {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, JADE} = themed;

  const { t, i18n } = useTranslation();
  const newWorkspaceLabel = i18n.language.startsWith('tr') ? 'Yeni Çalışma' : 'New Workspace';
  const navigation = useNavigation<any>();
  const tutorial = useTutorial();
  const isScoutWiseTutorial = tutorial.active && tutorial.stage === 'scoutwise';
  const [profile, setProfile] = useState<Profile | null>(null);
  const [savingConsent, setSavingConsent] = useState(false);
  const consentSaveLock = useRef(false);
  const profileRequest = useRef<Promise<Profile> | null>(null);
  const openingModeRef = useRef(false);
  const [openingMode, setOpeningMode] = useState(false);
  const unlimitedProCredits = !!profile && (profile.plan === 'Pro Monthly' || profile.plan === 'Pro Yearly') &&
    !!profile.subscriptionEndAt && new Date(profile.subscriptionEndAt).getTime() > Date.now();
  const [accessModal, setAccessModal] = useState<'tutorial' | 'exhausted' | null>(null);
  useFocusEffect(React.useCallback(() => {
    let active = true;
    const request = getMe();
    profileRequest.current = request;
    request.then(me => {
      if (active) setProfile(me);
    }).catch(() => {}).finally(() => {
      if (profileRequest.current === request) profileRequest.current = null;
    });
    return () => { active = false; };
  }, [navigation, tutorial.active]));
  const [menuOpen,setMenuOpen]=useState(true);
  const [activeMode,setActiveMode]=useState<Exclude<ProWorkspaceMode,'forecast'>|null>(null);
  const [workspaceReady,setWorkspaceReady]=useState(false);
  const [proChildGuidePage,setProChildGuidePage]=useState('proDirect');
  const [resetting,setResetting]=useState(false);
  const directOpened = useRef('');
  const resetLock = useRef(false);
  const [strategy, setStrategy] = useState('');
  useFocusEffect(React.useCallback(() => {
    let active = true;
    void loadStrategy().then(value => {if (active) setStrategy(value);}).catch(() => {});
    return () => {active = false;};
  }, []));
  const [sessionId, setSessionId] = useState<string>('');
  const [directBusy, setDirectBusy] = useState(false);
  const directBusyRef = useRef(false);
  useProPageGuide(menuOpen ? "proWelcome" : proChildGuidePage);

  // The drawer header places this screen below window Y=0. Keyboard coordinates
  // are window-based, so measure that offset instead of assuming a header height.
  const keyboardFrameRef = useRef<View>(null);
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const measureKeyboardOffset = React.useCallback(() => {
    if (Platform.OS !== 'ios') return;
    keyboardFrameRef.current?.measureInWindow((_x, y) => {
      setKeyboardOffset(Math.max(0, y));
    });
  }, []);
  useFocusEffect(React.useCallback(() => {
    const frame = requestAnimationFrame(measureKeyboardOffset);
    return () => cancelAnimationFrame(frame);
  }, [measureKeyboardOffset]));

  // Android's adjustResize already sizes this screen to the visible window.
  // Extra keyboard padding can leave a blank area when Gboard floats or closes.

  useEffect(() => {
    (async () => {
      const sid = await getSessionId();
      const strat = await loadStrategy();

      setSessionId(sid);
      setStrategy(strat);
      setWorkspaceReady(true);

      const ok = await healthcheck();
      if (!ok) {
        Alert.alert(
          t('backendUnreachable', 'Backend Unreachable'),
          t('checkApiBaseUrl', 'Check your connection'),
        );
      }

    })();
  }, [t]);

  async function acceptAIConsent() {
    if (!profile || profile.consent || consentSaveLock.current) return;
    consentSaveLock.current = true;
    setSavingConsent(true);
    try {
      const updated = await updateConsent(true);
      setProfile(updated);
    } catch {
      Alert.alert(t('error'), t('proAIConsentSaveError'));
    } finally {
      consentSaveLock.current = false;
      setSavingConsent(false);
    }
  }

  function openMenu(){Keyboard.dismiss();setMenuOpen(true);}
  function resumeWorkspace(){setMenuOpen(false);}
  async function selectMode(mode:ProWorkspaceMode){
    if (!workspaceReady || resetting || savingConsent || directBusyRef.current || openingModeRef.current) return;
    openingModeRef.current = true;
    try {
      let currentProfile = profile;
      if (!tutorial.active && !currentProfile) {
        setOpeningMode(true);
        // Reuse the focus request instead of dropping the user's first tap.
        currentProfile = await (profileRequest.current ?? getMe());
        if (!navigation.isFocused()) return;
        setProfile(currentProfile);
      }
      if (!tutorial.active && !currentProfile?.consent) { setMenuOpen(true); return; }
      if (mode==='forecast') {Keyboard.dismiss();navigation.navigate('ProMatchForecast');return;}
      directOpened.current = sessionId;
      setActiveMode(mode);resumeWorkspace();
    } catch {
      if (navigation.isFocused()) Alert.alert(
        t('error', 'Error'),
        i18n.language.startsWith('tr') ? 'Hesap bilgileri yüklenemedi. Lütfen yeniden dene.' : 'Could not load your account. Please try again.',
      );
    } finally {
      openingModeRef.current = false;
      setOpeningMode(false);
    }
  }
  async function startNewWorkspace(){
    if(resetLock.current||directBusyRef.current||openingModeRef.current||!workspaceReady)return;
    resetLock.current=true;setResetting(true);Keyboard.dismiss();
    try{
      // Keep comparison drafts isolated between workspaces.
      const fresh=await getSessionId(true);
      setSessionId(fresh);
      setActiveMode(null);
      setMenuOpen(true);
    }catch(error){Alert.alert(t('workspaceFailedTitle','Workspace could not be created'),String(error));}
    finally{resetLock.current=false;setResetting(false);}
  }

  const newWorkspaceDisabled = directBusy || resetting || openingMode || !workspaceReady || isScoutWiseTutorial;
  const homeDisabled = !workspaceReady || resetting || directBusy || openingMode || savingConsent || (!tutorial.active && !profile?.consent);

  return (
    <View
      ref={keyboardFrameRef}
      style={styles.wrap}
      collapsable={false}
      onLayout={measureKeyboardOffset}
    >
    <KeyboardAvoidingView
      style={styles.wrap}
      enabled={Platform.OS === 'ios'}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={keyboardOffset}
    >
      <View style={{ flex: 1 }}>

        {!menuOpen && (
          <View style={styles.directToolbar}>
            <TouchableOpacity testID="pro-direct-home" accessibilityRole="button"
              accessibilityLabel={i18n.language.startsWith('tr') ? 'Menüye Dön' : 'Back to Menu'}
              onPress={openMenu} style={styles.directBack}>
              <ArrowLeft size={16} color={JADE} />
              <Text style={styles.directBackText}>ScoutWise Pro</Text>
            </TouchableOpacity>
            <TouchableOpacity testID="pro-direct-new" accessibilityRole="button" accessibilityLabel={newWorkspaceLabel}
              accessibilityState={{ disabled: newWorkspaceDisabled }} disabled={newWorkspaceDisabled}
              onPress={() => void startNewWorkspace()} style={[styles.directNew, newWorkspaceDisabled && styles.toolbarBtnDisabled]}>
              <Text style={styles.directNewText}>{newWorkspaceLabel}</Text>
            </TouchableOpacity>
            {!tutorial.active && profile && (
              <Text style={styles.directCredits}>
                {i18n.language.startsWith('tr') ? 'Pro kredisi' : 'Pro credits'} · {unlimitedProCredits ? '∞' : Math.max(0, profile.freeChatMessagesRemaining ?? 0)}
              </Text>
            )}
          </View>
        )}

        <ChatAccessModal visible={accessModal !== null} tutorial={accessModal === 'tutorial'} onClose={() => setAccessModal(null)} onAction={() => {
          const preview = accessModal === 'tutorial';
          setAccessModal(null);
          if (preview) { tutorial.completeTutorial(); navigation.navigate('ProHome'); }
          else { navigation.getParent()?.navigate('Profile', { screen: 'ManagePlan' }); }
        }} />
        {directOpened.current === sessionId && !!sessionId && <View style={{flex: !menuOpen && (activeMode === 'direct'||activeMode === 'discovery') ? 1 : 0, display: !menuOpen && (activeMode === 'direct'||activeMode === 'discovery') ? 'flex' : 'none'}}><ProDirectPlayerSearch onGuidePageChange={setProChildGuidePage} trial={!!profile&&isChatCreditPlan(profile.plan)} mode={activeMode==='discovery'?'discovery':'direct'} key={sessionId} sessionId={sessionId} strategy={strategy} onEditStrategy={() => navigation.navigate('LegacyStrategy')} onAccessRequired={() => setAccessModal('exhausted')} onBusyChange={busy => {directBusyRef.current = busy; setDirectBusy(busy);}} onCreditsChanged={() => {void getMe().then(setProfile).catch(() => {});}} /></View>}
        {menuOpen ? (
          <ProGuidedScrollView style={styles.homeScroll} contentContainerStyle={styles.homeContent} keyboardShouldPersistTaps="handled">
            <ProWorkspaceWelcome
              consent={!tutorial.active && profile && !profile.consent
                ? <ProAIConsentCard workspace saving={savingConsent} onAccept={() => void acceptAIConsent()} />
                : undefined}
              credits={!tutorial.active && profile
                ? unlimitedProCredits ? 'unlimited' : Math.max(0, profile.freeChatMessagesRemaining ?? 0)
                : undefined}
              disabled={homeDisabled}
              newWorkspaceDisabled={newWorkspaceDisabled}
              opening={openingMode}
              strategy={strategy}
              onSelect={mode => void selectMode(mode)}
              onResume={activeMode ? resumeWorkspace : undefined}
              onNewWorkspace={() => void startNewWorkspace()}
              onEditStrategy={() => navigation.navigate('LegacyStrategy')}
              onPlans={!tutorial.active && profile && !canUseChat(profile) ? () => navigation.navigate('ProPlans') : undefined}
            />
          </ProGuidedScrollView>
        ) : null}
      </View>
    </KeyboardAvoidingView>
    </View>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {BG, CARD, JADE, LINE, TEXT, MUTED} = colors;

  const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: BG },
  homeScroll: { flex: 1 },
  homeContent: { padding: 14, paddingBottom: 32 },
  directToolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, paddingHorizontal: 14, borderBottomWidth: 1, borderColor: LINE },
  directBack: { minHeight: 44, flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  directBackText: { color: JADE, fontSize: 13, fontWeight: '600', flexShrink: 1 },
  directNew: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 6, backgroundColor: CARD },
  directNewText: { color: TEXT, fontSize: 12, fontWeight: '600' },
  directCredits: { color: MUTED, fontSize: 12, fontVariant: ['tabular-nums'], paddingVertical: 6 },
  toolbarBtnDisabled: { opacity: 0.45 },
});
  return {JADE, styles};
});
