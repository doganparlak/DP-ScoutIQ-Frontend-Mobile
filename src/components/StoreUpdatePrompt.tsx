import React from 'react';
import {ActivityIndicator, Alert, AppState, Modal, Platform, Pressable, Text, View} from 'react-native';
import {ArrowUpRight, X} from 'lucide-react-native';
import {useTranslation} from 'react-i18next';
import {createThemedStyles, useThemedStyles, type ThemeColors} from '@/theme';
import {acquireAdPresentation, releaseAdPresentation} from '@/ads/presentation';
import {acknowledgeStoreUpdate, availableStoreUpdate, installedStoreVersion, isExistingStoreUpdateInstall, openStoreUpdate, type StoreUpdate} from '@/services/storeUpdates';
import {STORE_UPDATE_URLS} from '@/utils/storeUpdatePolicy';

type Notice = StoreUpdate & {preview?: boolean};

/** Optional store update. OTA updates continue to use their own update flow. */
export default function StoreUpdatePrompt({ready}: {ready: boolean}) {
  const {s, JADE, MUTED} = useThemedStyles(getTheme);
  const {i18n} = useTranslation();
  const [notice, setNotice] = React.useState<Notice | null>(null);
  const [opening, setOpening] = React.useState(false), [error, setError] = React.useState(false);
  const noticeRef = React.useRef<Notice | null>(null), lease = React.useRef<symbol | null>(null);
  const closingTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = React.useRef(true);
  const tr = notice?.preview || i18n.language.startsWith('tr');
  const store = Platform.OS === 'android' ? 'Google Play' : 'App Store';

  const present = React.useCallback((value: Notice) => {
    if (!mounted.current || AppState.currentState !== 'active' || noticeRef.current) return false;
    const owner = acquireAdPresentation();
    if (!owner) return false;
    clearTimeout(closingTimer.current); lease.current = owner;
    noticeRef.current = value; setError(false); setOpening(false); setNotice(value);
    return true;
  }, []);

  const close = React.useCallback(() => {
    const value = noticeRef.current;
    noticeRef.current = null; setNotice(null); setError(false);
    if (value && !value.preview) void acknowledgeStoreUpdate(value.version).catch(() => {});
    // Keep other fullscreen presentations out until the native modal dismisses.
    const owner = lease.current;
    closingTimer.current = setTimeout(() => {
      if (owner) releaseAdPresentation(owner);
      if (lease.current === owner) lease.current = null;
    }, 400);
  }, []);

  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false; clearTimeout(closingTimer.current);
      if (lease.current) releaseAdPresentation(lease.current);
      lease.current = null;
    };
  }, []);

  React.useEffect(() => {
    if (!ready || __DEV__) return; // Real store notices are release-only.
    let alive = true, checking = false, lastCheck = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const eligible = isExistingStoreUpdateInstall().catch(() => false);
    const check = async () => {
      if (!alive || checking || noticeRef.current || AppState.currentState !== 'active' || Date.now() - lastCheck < 3600000) return;
      checking = true; lastCheck = Date.now();
      try {
        if (!await eligible || !alive) return;
        const value = await availableStoreUpdate();
        if (!alive || !value) return;
        let attempts = 0;
        const show = () => {
          if (!alive || AppState.currentState !== 'active') return;
          if (!present(value) && ++attempts < 20) timer = setTimeout(show, 1500);
        };
        show();
      } catch { /* Store availability must never interrupt access to the app. */ }
      finally {checking = false;}
    };
    timer = setTimeout(() => void check(), 1500);
    const subscription = AppState.addEventListener('change', state => {if (state === 'active') void check();});
    return () => {alive = false; clearTimeout(timer); subscription.remove();};
  }, [ready, present]);

  React.useEffect(() => {
    if (!__DEV__) return;
    const controls = {
      showPreview: () => {
        const installed = installedStoreVersion() || '2.2.1';
        const parts = installed.split('.').map(Number); parts[parts.length - 1]++;
        return present({version: parts.join('.'), installedVersion: installed,
          url: Platform.OS === 'android' ? STORE_UPDATE_URLS.android : STORE_UPDATE_URLS.ios, preview: true});
      },
      dismiss: close,
    };
    Object.assign(globalThis, {scoutwiseStoreUpdateTest: controls});
    return () => {
      const globals = globalThis as typeof globalThis & {scoutwiseStoreUpdateTest?: typeof controls};
      if (globals.scoutwiseStoreUpdateTest === controls) delete globals.scoutwiseStoreUpdateTest;
    };
  }, [present, close]);

  async function update() {
    if (!noticeRef.current || opening) return;
    const value = noticeRef.current;
    if (__DEV__ && value.preview && Platform.OS === 'ios') {
      Alert.alert(tr ? 'App Store bağlantısı' : 'App Store link', tr
        ? 'iOS simülatöründe App Store kullanılamaz. Gerçek cihazda Güncelle düğmesi ScoutWise’ın mağaza sayfasını açar.'
        : 'The App Store is unavailable in the iOS simulator. On a real device, Update opens ScoutWise’s store page.');
      return;
    }
    setOpening(true); setError(false);
    try {await openStoreUpdate(value); if (mounted.current && noticeRef.current === value) close();}
    catch {if (mounted.current && noticeRef.current === value) setError(true);}
    finally {if (mounted.current) setOpening(false);}
  }

  return <Modal transparent visible={!!notice} animationType="fade" statusBarTranslucent onRequestClose={close}>
    <View style={s.backdrop}>
      <View testID="store-update-dialog" style={s.card} accessibilityViewIsModal>
        <View style={s.heading}>
          <Text accessibilityRole="header" style={s.title}>{tr ? 'Yeni sürüm mevcut' : 'A new version is available'}</Text>
          <Pressable testID="store-update-close" accessibilityRole="button" accessibilityLabel={tr ? 'Kapat' : 'Close'} onPress={close} style={s.close}>
            <X size={19} color={MUTED} />
          </Pressable>
        </View>
        <Text style={s.body}>{tr ? 'ScoutWise’ın yeni sürümü hazır. En güncel deneyim için uygulamanı güncelleyebilirsin.' : 'A new version of ScoutWise is ready. Update your app for the latest experience.'}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={tr ? `${store} üzerinden güncelle` : `Update on ${store}`} disabled={opening} onPress={() => void update()} style={({pressed}) => [s.primary, pressed && s.pressed, opening && s.busy]}>
          {opening ? <ActivityIndicator color={JADE}/> : <><Text style={s.primaryText}>{tr ? 'Güncelle' : 'Update'}</Text><ArrowUpRight size={16} color={JADE}/></>}
        </Pressable>
        <Pressable accessibilityRole="button" onPress={close} style={({pressed}) => [s.later, pressed && s.pressed]}><Text style={s.laterText}>{tr ? 'Daha sonra' : 'Later'}</Text></Pressable>
        {error && <Text accessibilityLiveRegion="polite" style={s.error}>{tr ? 'Mağaza açılamadı. Lütfen tekrar dene.' : 'Could not open the store. Please try again.'}</Text>}

      </View>
    </View>
  </Modal>;
}

const getTheme = createThemedStyles(({CARD, DANGER, JADE, LINE, MUTED, PANEL, SELECTED, TEXT}: ThemeColors) => ({
  JADE, MUTED,
  s: {
    backdrop: {flex: 1, backgroundColor: 'rgba(0,0,0,.55)', alignItems: 'center' as const, justifyContent: 'center' as const, padding: 18},
    card: {width: '100%' as const, maxWidth: 400, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL, padding: 16, gap: 10},
    heading: {flexDirection: 'row' as const, alignItems: 'center' as const},
    title: {flex: 1, minWidth: 0, color: TEXT, fontSize: 18, lineHeight: 24, fontWeight: '600' as const},
    close: {width: 44, height: 44, alignItems: 'center' as const, justifyContent: 'center' as const},
    body: {color: MUTED, fontSize: 14, lineHeight: 21},
    primary: {minHeight: 46, borderWidth: 1, borderColor: JADE, backgroundColor: SELECTED, flexDirection: 'row' as const,
      alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, marginTop: 4, paddingHorizontal: 8},
    primaryText: {color: JADE, fontSize: 14, fontWeight: '600' as const},
    later: {minHeight: 44, alignItems: 'center' as const, justifyContent: 'center' as const, borderWidth: 1, borderColor: LINE, backgroundColor: CARD},
    laterText: {color: TEXT, fontSize: 13, fontWeight: '600' as const},
    error: {color: DANGER, fontSize: 12, lineHeight: 18},
    pressed: {opacity: .8}, busy: {opacity: .7},
  },
}));
