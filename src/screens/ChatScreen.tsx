import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
// src/screens/ChatScreen.tsx
import ProAIConsentCard from '@/components/ProAIConsentCard';
import ChatAccessModal from '@/components/ChatAccessModal';
import ChatInput from '@/components/ChatInput';
import ChatVisualsBlock from '@/components/ChatVisualsBlock';
import MessageBubble from '@/components/MessageBubble';
import ProDirectPlayerSearch from '@/components/ProDirectPlayerSearch';
import ProWorkspaceWelcome,{ type ProWorkspaceMode } from '@/components/ProWorkspaceWelcome';
import { ProGuidedScrollView,TutorialHint,TutorialPageGuide,useProPageGuide,useTutorial } from '@/components/Tutorial';
import { canUseChat,isChatCreditPlan } from '@/utils/chatAccess';
import { useFocusEffect,useNavigation } from '@react-navigation/native';
import { ArrowLeft } from 'lucide-react-native';
import * as React from 'react';
import {
Alert,
AppState,
AppStateStatus,
FlatList,
Keyboard,
KeyboardAvoidingView,
Platform,
StyleSheet,
Text,
TouchableOpacity,
View
} from 'react-native';

import { getMe,healthcheck,resetSession,sendChat,updateConsent,type Profile } from '@/services/api';

import { getSessionId,loadHistory,loadStrategy,saveHistory } from '@/storage';
import type { ChatMessage,PlayerData } from '@/types';
import { useTranslation } from 'react-i18next';


const { useState, useEffect, useRef } = React;

// Extend ChatMessage locally to support "visuals" items that carry players
type ChatVisualKind = 'playerCard' | 'pitchMap' | 'metrics';

type ChatMessageExt = ChatMessage & {
  kind?: 'text' | 'visuals';
  visualKind?: ChatVisualKind;
  players?: PlayerData[];
  pending?: boolean;
};

// Only the roles your backend endpoint expects from the chat payload
type ChatPayloadRole = 'user' | 'assistant';
type ChatPayloadItem = { role: ChatPayloadRole; content: string };

const TUTORIAL_GYOKERES_INTERPRETATION =
  'Viktor Gyokeres is a strong center-forward profile for a team that wants a direct outlet, penalty-box presence, and repeated threat in transition. His scoring output, carrying power, and ability to attack space make him especially useful when your strategy asks the striker to stretch the back line while still receiving under pressure. The main scouting question is how cleanly that physical dominance translates against deeper blocks, but his recent data suggests a forward who can turn volume into high-impact chances.';

function formatScoutWiseNarrative(text: string) {
  const initialPlaceholders: string[] = [];
  const cleaned = text
    .split(/\n+/)
    .map((line) =>
      line
        .trim()
        .replace(/^([•*-]|\d+[.)])\s+/, '')
        .replace(/^#+\s*/, ''),
    )
    .filter(Boolean);

  const paragraph = cleaned
    .join(' ')
    .replace(/\b([A-ZÇĞİÖŞÜ])\.(?=\s+[A-ZÇĞİÖŞÜ][\p{L}'-]+)/gu, (match) => {
      const token = `__INITIAL_${initialPlaceholders.length}__`;
      initialPlaceholders.push(match);
      return token;
    });

  const sentences = paragraph
    .split(/(?<=[.!?])\s+|(?<=[.!?])(?=[A-ZÇĞİÖŞÜa-zçğıöşü])/u)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
    .map((sentence) =>
      sentence.replace(/__INITIAL_(\d+)__/g, (_, index) => initialPlaceholders[Number(index)] || ''),
    );

  const bulletItems = sentences.length ? sentences : cleaned;
  return bulletItems.map((sentence) => `• ${sentence}`).join('\n');
}

function hasPitchMapData(player: PlayerData) {
  const meta = player.meta as (PlayerData['meta'] & Record<string, unknown>) | undefined;
  if (!meta) return false;
  const counts = meta.positionCounts ?? meta.position_counts;
  const names = meta.positionNamesSeen ?? meta.position_names_seen;
  return Boolean(
    (counts && typeof counts === 'object' && !Array.isArray(counts) && Object.keys(counts).length) ||
      (Array.isArray(names) && names.length),
  );
}

export default function ChatScreen() {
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
  const listOffset=useRef(0),restoreOffset=useRef<number|null>(null),resetLock=useRef(false);
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState<ChatMessageExt[]>([]);
  const [sending, setSending] = useState(false);
  const [strategy, setStrategy] = useState('');
  useFocusEffect(React.useCallback(() => {
    let active = true;
    void loadStrategy().then(value => {if (active) setStrategy(value);}).catch(() => {});
    return () => {active = false;};
  }, []));
  const [sessionId, setSessionId] = useState<string>('');
  const [directBusy, setDirectBusy] = useState(false);
  const directBusyRef = useRef(false), activeModeRef = useRef(activeMode);
  activeModeRef.current = activeMode;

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

  useProPageGuide(menuOpen?'proWelcome':((activeMode==='direct'||activeMode==='discovery')?proChildGuidePage:'proChat'));
  const flatRef = useRef<FlatList<ChatMessageExt>>(null);
  const pendingIdRef = React.useRef<string | null>(null);
  const tutorialPreviewWasActive = React.useRef(false);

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
        navigation.navigate('ProHome');
      }
    }).catch(() => navigation.navigate('ProHome'));
  }, [navigation, tutorial.active, tutorial.activePage]);

  React.useEffect(() => {
    if (tutorial.active && tutorial.activePage === 'pro' && tutorial.activeFrame === 0) {
      navigation.navigate('LegacyStrategy');
    }
    if (tutorial.active && tutorial.activePage === 'pro' && tutorial.activeFrame === 1) setMenuOpen(false);
  }, [navigation, tutorial.active, tutorial.activeFrame, tutorial.activePage]);

  // AppState + retry bookkeeping
  const appStateRef = React.useRef<AppStateStatus>(AppState.currentState);
  const sendingRef = React.useRef<boolean>(false);

  // ---- IMPORTANT: per-attempt tracking to avoid "2nd switch alerts"
  const attemptSeqRef = React.useRef<number>(0);                 // increments every attempt
  const inFlightAttemptRef = React.useRef<number>(0);            // the latest attempt key
  const bgDuringAttemptRef = React.useRef<Record<number, boolean>>({}); // attemptKey -> backgrounded?

  // Keep the last request so we can retry it when coming back to foreground
  const pendingRequestRef = React.useRef<{
    payload: ChatPayloadItem[];
    sessionId: string;
    requestId: string;
  } | null>(null);

  // Keep sendingRef in sync (so AppState listener can read it without stale closures)
  useEffect(() => {
    sendingRef.current = sending;
  }, [sending]);

  // boot
  useEffect(() => {
    (async () => {
      const sid = await getSessionId();
      const hist = await loadHistory();
      const strat = await loadStrategy();

      setSessionId(sid);
      setMessages(hist as ChatMessageExt[]);
      setStrategy(strat);
      setWorkspaceReady(true);

      const ok = await healthcheck();
      if (!ok) {
        Alert.alert(
          t('backendUnreachable', 'Backend Unreachable'),
          t('checkApiBaseUrl', 'Check your connection'),
        );
      }

      // If no local history, clear server memory so "seen players" is empty
      if ((hist || []).length === 0) {
        try {
          await resetSession(sid);
        } catch {}
      }

    })();
  }, [t]);

  useEffect(() => {
    if (isScoutWiseTutorial && tutorial.scoutWiseStep === 'chatInput') {
      setInputText(t('tutorialChatSampleQuery', 'find me a center forward'));
    }
  }, [isScoutWiseTutorial, t, tutorial.scoutWiseStep]);

  // persist chat locally
  useEffect(() => {
    if (!workspaceReady || resetting) return;
    const id = setTimeout(() => {
      saveHistory(messages as ChatMessage[]);
    }, 1000); // 300–1000ms is fine

    return () => clearTimeout(id);
  }, [messages,workspaceReady,resetting]);

  function append(msg: Omit<ChatMessageExt, 'id' | 'createdAt'> & { id?: string }) {
    const withMeta: ChatMessageExt = {
      id: msg.id || Math.random().toString(36).slice(2),
      createdAt: Date.now(),
      ...msg,
    };
    setMessages((m) => [...m, withMeta]);
    return withMeta.id;
  }

  function removePendingBubbleIfCurrentAttempt(attemptKey: number) {
    // Only the latest in-flight attempt is allowed to mutate the UI.
    if (attemptKey !== inFlightAttemptRef.current) return;

    const pendingId = pendingIdRef.current;
    if (pendingId) {
      // React may run this updater after the ref is cleared or reused.
      setMessages((m) => m.filter((x) => x.id !== pendingId));
      pendingIdRef.current = null;
    }
  }

  function clearAttemptFlags(attemptKey: number) {
    // best-effort cleanup to avoid unbounded growth
    const flags = bgDuringAttemptRef.current;
    delete flags[attemptKey];

    // also prune old ones sometimes
    const keys = Object.keys(flags).map((k) => Number(k)).sort((a, b) => a - b);
    if (keys.length > 10) {
      for (const k of keys.slice(0, keys.length - 10)) delete flags[k];
    }
  }

  async function performChatRequest(payload: ChatPayloadItem[], sid: string, attemptKey: number, requestId: string) {
    const currentStrategy = await loadStrategy();
    const res = await sendChat(payload, sid, currentStrategy, false, requestId);
    if (typeof res.freeChatMessagesRemaining === 'number') {
      setProfile(previous => previous ? { ...previous, freeChatMessagesRemaining: res.freeChatMessagesRemaining as number } : previous);
    }

    // If a newer attempt started while we were waiting, ignore this result completely.
    if (attemptKey !== inFlightAttemptRef.current) {
      clearAttemptFlags(attemptKey);
      return res;
    }

    // Success: clear retry state
    pendingRequestRef.current = null;

    // Remove pending bubble BEFORE appending real content
    removePendingBubbleIfCurrentAttempt(attemptKey);

    const players = Array.isArray(res?.data?.players) ? (res.data.players as PlayerData[]) : [];
    const visualPlayers =
      isScoutWiseTutorial && tutorial.scoutWiseStep === 'chatInput'
        ? players.map((player) => {
            const normalizedName = player.name.toLocaleLowerCase('en-US');
            if (!normalizedName.includes('gyokeres') && !normalizedName.includes('gyökeres')) {
              return player;
            }

            return {
              ...player,
              meta: {
                ...player.meta,
                potential: 82,
                form: 78,
              },
            };
          })
        : players;
    const narrative =
      isScoutWiseTutorial && tutorial.scoutWiseStep === 'chatInput'
        ? t('tutorialGyokeresInterpretation', TUTORIAL_GYOKERES_INTERPRETATION)
        : String(res?.response ?? '');

    // 1) Append the player card, pitch map, and metric visuals as dedicated history items.
    if (visualPlayers.length > 0) {
      append({ role: 'assistant', content: '', kind: 'visuals', visualKind: 'playerCard', players: visualPlayers });

      if (visualPlayers.some(hasPitchMapData)) {
        append({ role: 'assistant', content: '', kind: 'visuals', visualKind: 'pitchMap', players: visualPlayers });
      }

      append({ role: 'assistant', content: '', kind: 'visuals', visualKind: 'metrics', players: visualPlayers });
    }

    // 2) Keep the interpretation in one ScoutWise bubble with bullet lines.
    const formattedNarrative = formatScoutWiseNarrative(narrative.trim());
    if (formattedNarrative.trim()) {
      append({ role: 'assistant', content: formattedNarrative, kind: 'text' });
    }

    clearAttemptFlags(attemptKey);
    if (isScoutWiseTutorial && tutorial.scoutWiseStep === 'chatInput') {
      tutorial.setScoutWiseStep('chatResponse');
    }
    return res;
  }

  async function runAttempt(payload: ChatPayloadItem[], sid: string, requestId: string) {
    // Create a NEW attempt key for this network attempt
    const attemptKey = ++attemptSeqRef.current;
    inFlightAttemptRef.current = attemptKey;
    bgDuringAttemptRef.current[attemptKey] = false;

    sendingRef.current = true;
    setSending(true);

    try {
      await performChatRequest(payload, sid, attemptKey, requestId);
    } catch (err: any) {
      // If a newer attempt started, ignore this failure (don't alert, don't clean UI)
      if (attemptKey !== inFlightAttemptRef.current) {
        clearAttemptFlags(attemptKey);
        return;
      }

      const suppress = !!bgDuringAttemptRef.current[attemptKey];
      const activeNow = appStateRef.current === 'active';

      if (!suppress && activeNow) {
        // Real foreground error: remove pending + alert + clear retry state
        removePendingBubbleIfCurrentAttempt(attemptKey);
        pendingRequestRef.current = null;
        if (String(err?.message).includes('CHAT_TRIAL_EXHAUSTED')) {
          setProfile(previous => previous ? { ...previous, freeChatMessagesRemaining: 0 } : previous);
          setAccessModal('exhausted');
        } else if (String(err?.message).includes('CHAT_REQUEST_PENDING')) {
          // Keep the same request ID; retry explicitly without spending again.
          pendingRequestRef.current = { payload, sessionId: sid, requestId };
          Alert.alert(t('chatFailedTitle', 'Chat'), i18n.language.startsWith('tr') ? 'Mesajın hâlâ işleniyor. Biraz sonra tekrar dene.' : 'Your message is still processing. Try again shortly.', [
            { text: t('notNow', 'Not now') },
            { text: t('retry', 'Retry'), onPress: () => { if (!sendingRef.current) void runAttempt(payload, sid, requestId); } },
          ]);
        } else {
          // Failed or interrupted responses can be safely retried with the original ID.
          getMe().then(setProfile).catch(() => {});
          Alert.alert(t('chatFailedTitle', 'Chat failed'), String(err?.message || err), [
            { text: t('notNow', 'Not now') },
            { text: t('retry', 'Retry'), onPress: () => { if (!sendingRef.current) void runAttempt(payload, sid, requestId); } },
          ]);
        }
      } else {
        // Background/inactive (or backgrounded during attempt):
        // keep pending bubble + pendingRequestRef, so it retries on resume.
      }

      clearAttemptFlags(attemptKey);
    } finally {
      // Only the latest attempt is allowed to end "sending"
      if (attemptKey === inFlightAttemptRef.current) {
        sendingRef.current = false;
        setSending(false);
      }
    }
  }

  // AppState listener: mark backgrounding + retry on resume
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      appStateRef.current = nextState;

      // If we background while a request is in-flight, mark it for the CURRENT attempt key.
      if ((nextState === 'background' || nextState === 'inactive') && sendingRef.current) {
        const k = inFlightAttemptRef.current;
        if (k) bgDuringAttemptRef.current[k] = true;
      }

      // Retry pending chat when returning to active
      if (nextState === 'active' && activeModeRef.current !== 'direct' && !directBusyRef.current && pendingRequestRef.current && !sendingRef.current) {
        const req = pendingRequestRef.current;
        if (!req) return;

        // Start a brand-new attempt (new attemptKey)
        runAttempt(req.payload, req.sessionId, req.requestId);
      }
    });

    return () => sub.remove();
  }, []);

  async function send(text: string) {
    if (!text.trim() || sendingRef.current || !workspaceReady || resetting) return;
    if (tutorial.active) {
      Keyboard.dismiss();
      setAccessModal('tutorial');
      return;
    }
    sendingRef.current = true;
    let currentProfile: Profile;
    try {
      currentProfile = await getMe();
      setProfile(currentProfile);
    } catch (error) {
      sendingRef.current = false;
      Alert.alert(t('chatFailedTitle', 'Chat failed'), String(error));
      return;
    }
    if (!canUseChat(currentProfile)) {
      sendingRef.current = false;
      Keyboard.dismiss();
      setAccessModal('exhausted');
      return;
    }

    if (!currentProfile.consent) {
      sendingRef.current=false;
      Keyboard.dismiss();
      setMenuOpen(true);
      return;
    }

    // 1) Append the user's message
    setInputText('');
    const userMsg: Omit<ChatMessageExt, 'id' | 'createdAt'> = {
      role: 'user',
      content: text.trim(),
      kind: 'text',
    };
    append(userMsg);

    // 2) Add a temporary assistant bubble (pending)
    const pendingId = append({
      role: 'assistant',
      content: '',
      kind: 'text',
      pending: true,
      id: 'pending-' + Math.random().toString(36).slice(2),
    });
    pendingIdRef.current = pendingId;

    // 3) Build payload (text-only)
    const textOnly = messages
      .filter((m) => (m.kind ?? 'text') === 'text')
      .concat({ ...userMsg, id: 'temp', createdAt: Date.now() });

    // IMPORTANT: enforce payload role type to avoid Role including "system"
    const payload: ChatPayloadItem[] = textOnly
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .map((m) => ({ role: m.role as ChatPayloadRole, content: m.content }));

    // Save for retry if background kills the request
    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    pendingRequestRef.current = { payload, sessionId, requestId };

    // Start attempt
    void runAttempt(payload, sessionId, requestId);
  }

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
  function resumeWorkspace(){restoreOffset.current=listOffset.current;setMenuOpen(false);}
  async function selectMode(mode:ProWorkspaceMode){
    if (!workspaceReady || resetting || sending || savingConsent || directBusyRef.current || openingModeRef.current) return;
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
    if(resetLock.current||sendingRef.current||directBusyRef.current||openingModeRef.current||!workspaceReady)return;
    resetLock.current=true;setResetting(true);Keyboard.dismiss();
    const previous=sessionId;
    try{
      // A fresh token makes this workspace independent of old server cleanup.
      const fresh=await getSessionId(true);
      await saveHistory([]);
      setSessionId(fresh);setMessages([]);setInputText('');setActiveMode(null);
      pendingRequestRef.current=null;pendingIdRef.current=null;
      inFlightAttemptRef.current=++attemptSeqRef.current;bgDuringAttemptRef.current={};
      sendingRef.current=false;setSending(false);listOffset.current=0;restoreOffset.current=null;
      setMenuOpen(true);
      if(previous)void resetSession(previous).catch(()=>{});
    }catch(error){Alert.alert(t('chatFailedTitle','Workspace could not be created'),String(error));}
    finally{resetLock.current=false;setResetting(false);}
  }

  const empty = messages.length === 0;
  const newWorkspaceDisabled = sending || directBusy || resetting || openingMode || !workspaceReady || isScoutWiseTutorial;
  const homeDisabled = !workspaceReady || resetting || sending || directBusy || openingMode || savingConsent || (!tutorial.active && !profile?.consent);

  // Renders either a message bubble or a persisted visuals block
  const renderItem = React.useCallback(({ item }: { item: ChatMessageExt }) => {
    if (item.kind === 'visuals' && item.players?.length) {
      return <ChatVisualsBlock players={item.players} visualKind={item.visualKind} />;
    }

    return (
      <MessageBubble
        role={item.role === 'user' ? 'user' : 'assistant'}
        content={item.content}
        createdAt={item.createdAt}
        pending={item.pending}
      />
    );
  }, []);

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
              onResume={activeMode || messages.length || inputText ? resumeWorkspace : undefined}
              onNewWorkspace={() => void startNewWorkspace()}
              onEditStrategy={() => navigation.navigate('LegacyStrategy')}
              onPlans={!tutorial.active && profile && !canUseChat(profile) ? () => navigation.navigate('ProPlans') : undefined}
            />
          </ProGuidedScrollView>
        ) :(activeMode === 'direct'||activeMode === 'discovery') ? null : <>
        <FlatList
          ref={flatRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ListHeaderComponent={<View style={styles.tutorialGuide}><TutorialPageGuide page="proChat" frame={0} onShow={() => flatRef.current?.scrollToOffset({ offset: 0, animated: true })} /></View>}

          contentContainerStyle={
            empty
              ? { paddingTop: 12, paddingBottom: 24, gap: 8, flexGrow: 1 }
              : { paddingVertical: 8, paddingBottom: 24, flexGrow: 1 }
          }
          style={{ flex: 1 }}
          showsVerticalScrollIndicator
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          contentInset={{ bottom: 140 }}
          scrollIndicatorInsets={{ bottom: 140 }}
          initialNumToRender={10}
          maxToRenderPerBatch={6}
          windowSize={7}
          updateCellsBatchingPeriod={50}
          onScroll={event=>{listOffset.current=event.nativeEvent.contentOffset.y;}}
          onContentSizeChange={()=>{if(restoreOffset.current!==null){const offset=restoreOffset.current;restoreOffset.current=null;flatRef.current?.scrollToOffset({offset,animated:false});}}}
          scrollEventThrottle={16}
        />

        <View style={styles.visualCardWidth}>
          <TutorialHint
            visible={isScoutWiseTutorial && tutorial.scoutWiseStep === 'chatResponse'}
            title={t('tutorialChatResponseTitle', 'Review the response')}
            body={t(
              'tutorialChatResponseBody',
              'Scroll through the player card, charts, and interpretation.',
            )}
            actionLabel={t('tutorialEndTutorial', 'End tutorial')}
            onAction={() => {
              tutorial.completeTutorial();
              navigation.navigate('Strategy');
            }}
            onSkipAll={() => {
              tutorial.skipTutorial();
              navigation.navigate('Strategy');
            }}
            arrow="down"
          />
        </View>

        <ChatInput
          placeholder={undefined}
          value={inputText}
          onChangeText={setInputText}
          onSend={send}
          disabled={!workspaceReady || resetting || sending || (isScoutWiseTutorial && tutorial.scoutWiseStep === 'chatResponse')}
          tutorialActive={
            isScoutWiseTutorial &&
            (tutorial.scoutWiseStep === 'chatInput' || tutorial.scoutWiseStep === 'chatResponse')
          }
          tutorialVisible={isScoutWiseTutorial && tutorial.scoutWiseStep === 'chatInput'}
          onTutorialSkipAll={() => {
            tutorial.skipTutorial();
            navigation.navigate('Strategy');
          }}
        />
        </>}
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
  visualCardWidth: {
    marginHorizontal: 12,
  },
  tutorialGuide: { marginHorizontal: 12, marginBottom: 8 },
  toolbarBtnDisabled: { opacity: 0.45 },
});
  return {JADE, styles};
});
