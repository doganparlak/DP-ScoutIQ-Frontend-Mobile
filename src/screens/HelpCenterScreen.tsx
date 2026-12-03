import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ArrowLeft, ChevronDown, ChevronRight, X } from 'lucide-react-native';
import { normalizeSearchText, optionMatchesSearch } from '@/utils/searchSuggestions';
import React,{ useEffect,useMemo,useRef,useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
Alert,KeyboardAvoidingView,Linking,Platform,
Pressable,
ScrollView,
StyleSheet,
Text,
TextInput,
View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';


import { deleteAccount as apiDeleteAccount,sendReachOut } from '@/services/api';
import type { RootStackParamList } from '@/types';

type RootNav = NativeStackNavigationProp<RootStackParamList>;
type TabKey = 'how' | 'reach' | 'account';
type HelpGuide = { key: string; title: string; summary: string; steps: string[] };
type HelpGroup = { key: string; title: string; guides: HelpGuide[] };

const LEGAL_URLS = {
  en: {
    privacy: 'https://scoutwise.ai/legal/privacy/en',
    terms: 'https://scoutwise.ai/legal/terms/en',
  },
  tr: {
    privacy: 'https://scoutwise.ai/legal/privacy/tr',
    terms: 'https://scoutwise.ai/legal/terms/tr',
  },
  iosTerms: 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/',
} as const;


export default function HelpCenter() {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, JADE, MUTED} = themed;

  const nav = useNavigation<RootNav>();
  const { t, i18n } = useTranslation();
  const lang = (i18n.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en';
  const privacyUrl = LEGAL_URLS[lang].privacy;
  const termsUrl =
  Platform.OS === 'ios' ? LEGAL_URLS.iosTerms : LEGAL_URLS[lang].terms;

  const [selected, setSelected] = useState<TabKey>('how');
  const [expandedGuide, setExpandedGuide] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [hasSentThisLogin, setHasSentThisLogin] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [sending, setSending] = useState(false);
  const sendLock = useRef(false);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    (async () => {
      const v = await AsyncStorage.getItem('reachout_sent_this_login');
      setHasSentThisLogin(!!v);
    })();
  }, []);

  const openUrl = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        Alert.alert(
          t('cannotOpenLink', 'Cannot open link'),
          t('cannotOpenLinkDesc', 'Your device cannot open this link right now.'),
        );
        return;
      }
      await Linking.openURL(url);
    } catch (e: any) {
      Alert.alert(
        t('cannotOpenLink', 'Cannot open link'),
        String(e?.message || t('tryAgain', 'Please try again.')),
      );
    }
  };

  const onPressDelete = () => {
    Alert.alert(
      t('deleteAccountTitle', 'Delete account'),
      t('deleteAccountConfirm', 'Are you sure you want to permanently delete your account and all data? This cannot be undone.'),
      [
        { text: t('no', 'No'), style: 'cancel' },
        {
          text: t('yes', 'Yes'),
          style: 'destructive',
          onPress: async () => {
            if (deleting) return;
            try {
              setDeleting(true);
              await apiDeleteAccount();
              await AsyncStorage.multiRemove(['auth_token', 'reachout_sent_this_login']);

              Alert.alert(
                t('accountDeletedTitle', 'Account deleted'),
                t('accountDeletedDesc', 'We lost a valuable scout and a tactician.'),
                [
                  {
                    text: t('ok', 'OK'),
                    onPress: () =>
                      nav.reset({
                        index: 0,
                        routes: [{ name: 'Auth' }], // <-- reset to top-level Auth (not Welcome)
                      }),
                  },
                ],
              );
            } catch (e: any) {
              Alert.alert(t('deleteFailed', 'Delete failed'), e?.message || t('tryAgain', 'Please try again.'));
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  const onSendMessage = async () => {
    if (sendLock.current) return;
    if (hasSentThisLogin) {
      Alert.alert(t('limitReached', 'Limit reached'), t('oneMsgPerLogin', 'You can send one message per login.'));
      return;
    }
    const clean = message.trim();
    if (!clean) {
      Alert.alert(t('messageRequired', 'Message required'), t('pleaseWriteMessage', 'Please write a brief message so we can help.'));
      return;
    }
    sendLock.current = true;
    setSending(true);
    try {
      await sendReachOut(clean);
      Alert.alert(t('messageSent', 'Message sent'), t('weWillFollowUp', 'We will get back to you shortly.'));
      setSentMessage(clean);
      setMessage('');
      inputRef.current?.blur();
      setHasSentThisLogin(true);
      await AsyncStorage.setItem('reachout_sent_this_login', '1');
    } catch (e: any) {
      Alert.alert(t('sendFailed', 'Send failed'), String(e?.message || t('tryAgain', 'Please try again.')));
    } finally {
      sendLock.current = false;
      setSending(false);
    }
  };

  const tabs = useMemo(
    () => [
      { key: 'how' as const, label: t('tabHowTo', 'How to use') },
      { key: 'reach' as const, label: t('tabReachOut', 'Reach out') },
      { key: 'account' as const, label: t('tabSettings', 'Settings') },
    ],
    [t],
  );

  const groups = useMemo<HelpGroup[]>(() => {
    const guide = (key: string, title: string, summary: string, steps: string[]): HelpGuide =>
      ({ key, title: t(title), summary: t(summary), steps: steps.map(step => t(step)) });
    return [
      {
        key: 'workspace', title: t('helpGuideWorkspace'), guides: [
          guide('panel', 'tabProfile', 'helpGuidePanelSummary', ['helpGuidePanel1', 'helpGuidePanel2', 'helpGuidePanel3']),
          guide('pro', 'tabScoutWisePro', 'helpGuideProSummary', [
            'helpGuidePro1', 'helpGuidePro2', 'helpGuideProFit', 'helpGuidePro3', 'helpGuidePro4', 'helpGuideProTrial', 'helpGuidePro5',
          ]),
        ],
      },
      {
        key: 'explore', title: t('exploreTitle'), guides: [
          guide('playerPool', 'portfolioPlayers', 'helpGuidePlayerPoolSummary', ['helpGuidePlayerPool1', 'helpGuidePlayerPool2', 'helpGuidePlayerPool3']),
          guide('seasonData', 'seasonDataWorkspace', 'helpGuideSeasonSummary', ['helpGuideSeason1', 'helpGuideSeason2', 'helpGuideSeason3']),
          guide('teamPool', 'portfolioTeams', 'helpGuideTeamPoolSummary', ['helpGuideTeamPool1', 'helpGuideTeamPool2', 'helpGuideTeamPool3', 'helpGuideTeamPool4']),
          guide('teamAnalysis', 'teamAnalysisWorkspace', 'helpGuideTeamAnalysisSummary', ['helpGuideTeamAnalysis1', 'helpGuideTeamAnalysis2', 'helpGuideTeamAnalysis3']),
          guide('leaguePool', 'exploreLeagues', 'helpGuideLeaguePoolSummary', ['helpGuideLeaguePool1', 'helpGuideLeaguePool2', 'helpGuideLeaguePool3', 'helpGuideLeaguePool4']),
          guide('leaguePerformance', 'leaguePerformanceWorkspace', 'helpGuideLeaguePerformanceSummary', ['helpGuideLeaguePerformance1', 'helpGuideLeaguePerformance2', 'helpGuideLeaguePerformance3']),
          guide('matchPool', 'portfolioMatches', 'helpGuideMatchPoolSummary', [
            'helpGuideMatchPool1', 'helpGuideMatchPool2', 'helpGuideMatchPool3', 'helpGuideMatchPool4', 'helpGuidePreMatchForecast', 'helpGuideMatchForecastAccess', 'helpGuidePostMatchForecast',
          ]),
        ],
      },
      {
        key: 'portfolio', title: t('portfolioTitle'), guides: [
          guide('playerPortfolio', 'portfolioWorkspace', 'helpGuidePlayerPortfolioSummary', ['helpGuidePlayerPortfolio1', 'helpGuidePlayerPortfolio2', 'helpGuidePlayerPortfolio3', 'helpGuideLineup']),
          guide('teamPortfolio', 'teamPortfolioWorkspace', 'helpGuideTeamPortfolioSummary', ['helpGuideTeamPortfolio1', 'helpGuideTeamPortfolio2', 'helpGuideTeamPortfolio3']),
          guide('matchPortfolio', 'matchPortfolioWorkspace', 'helpGuideMatchPortfolioSummary', ['helpGuideMatchPortfolio1', 'helpGuideMatchPortfolio2', 'helpGuideMatchPortfolio3']),
        ],
      },
      {
        key: 'compare', title: t('compareWorkspace'), guides: [
          guide('matchup', 'matchupWorkspace', 'helpGuideMatchupSummary', ['helpGuideMatchup1', 'helpGuideMatchup2', 'helpGuideMatchup3']),
          guide('similarPlayers', 'similarPlayersWorkspace', 'helpGuideSimilarSummary', ['helpGuideSimilar1', 'helpGuideSimilar2', 'helpGuideSimilar3']),
        ],
      },
      {
        key: 'engagement', title: t('interactionCenter'), guides: [
          guide('weekly', 'tabWeeklySearches', 'helpGuideWeeklySummary', ['helpGuideWeekly1', 'helpGuideWeekly2']),
          guide('scorePrediction', 'scorePredictionTitle', 'scorePredictionHelpSummary', ['scorePredictionGuide1', 'scorePredictionGuide2']),
          guide('daily', 'dailyScoutChallengeTitle', 'helpGuideDailySummary', ['helpGuideDaily1', 'helpGuideDaily2', 'helpGuideDaily3', 'helpGuideDaily4']),
        ],
      },
      {
        key: 'account', title: t('accountSettings'), guides: [
          guide('plan', 'managePlan', 'helpGuidePlanSummary', ['helpGuidePlan1', 'helpGuidePlan2']),
          guide('help', 'helpCenter', 'helpGuideHelpSummary', ['helpGuideHelp1', 'helpGuideHelp2', 'helpGuideHelp3']),
        ],
      },
    ];
  }, [t]);
  const normalizedQuery = normalizeSearchText(query);
  const visibleGroups = normalizedQuery ? groups.map(group => ({
    ...group,
    guides: group.guides.filter(guide => optionMatchesSearch([group.title, guide.title, guide.summary, ...guide.steps].join(' '), normalizedQuery)),
  })).filter(group => group.guides.length) : groups;

  return (
    <SafeAreaView style={styles.safe} edges={[]} testID="help-workspace">
      <View style={styles.toolbar}>
        <Pressable testID="help-back-panel" accessibilityRole="button" accessibilityLabel={t('backToProfile', 'Back to Panel')}
          onPress={() => (nav as any).navigate('Profile', { screen: 'MyProfile' })} style={styles.back}>
          <ArrowLeft size={16} color={JADE} /><Text style={styles.actionText}>{t('tabProfile', 'Panel')}</Text>
        </Pressable>
      </View>
      <View style={styles.tabs} accessibilityRole="tablist">
        {tabs.map(tab => {
          const active = selected === tab.key;
          return <Pressable key={tab.key} testID={`help-tab-${tab.key}`} accessibilityRole="tab" accessibilityState={{selected: active}}
            onPress={() => setSelected(tab.key)} style={[styles.tab, active && styles.selectedTab]}>
            <Text style={[styles.tabText, active && styles.actionText]}>{tab.label}</Text>
          </Pressable>;
        })}
      </View>

      <KeyboardAvoidingView style={styles.scroll} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView key={selected} style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {selected === 'how' && <>
            <View style={styles.searchRow}>
              <TextInput testID="help-guide-search" accessibilityLabel={t('helpGuideSearch')} placeholder={t('helpGuideSearch')}
                placeholderTextColor={MUTED} value={query} onChangeText={setQuery} autoCorrect={false} returnKeyType="search" style={styles.search} />
              {!!query && <Pressable accessibilityRole="button" accessibilityLabel={t('portfolioClear', 'Clear')}
                onPress={() => setQuery('')} style={styles.clear}><X size={18} color={MUTED} /></Pressable>}
            </View>
            {!visibleGroups.length && <Text style={styles.description} accessibilityLiveRegion="polite">{t('helpGuideNoResults')}</Text>}
            {visibleGroups.map(group => (
              <View key={group.key} style={styles.group}>
                <Text accessibilityRole="header" style={styles.groupTitle}>{group.title}</Text>
                <View style={styles.panel}>
                  {group.guides.map((guide, index) => {
                    const open = expandedGuide === guide.key;
                    return <View key={guide.key} style={index > 0 && styles.divider}>
                      <Pressable testID={`help-guide-${guide.key}`} accessibilityRole="button" accessibilityState={{expanded: open}}
                        onPress={() => setExpandedGuide(open ? null : guide.key)} style={[styles.guideRow, open && styles.selectedGuide]}>
                        <Text style={[styles.guideTitle, open && styles.actionText]}>{guide.title}</Text>
                        <ChevronDown size={16} color={open ? JADE : MUTED} style={open && styles.up} />
                      </Pressable>
                      {open && <View testID={`help-guide-body-${guide.key}`} style={styles.guideBody}>
                        <Text style={styles.summary}>{guide.summary}</Text>
                        {guide.steps.map(step => <Text key={step} style={styles.description}>{step}</Text>)}
                      </View>}
                    </View>;
                  })}
                </View>
              </View>
            ))}
          </>}

          {selected === 'reach' && <View style={[styles.panel, styles.card]}>
            <Text accessibilityRole="header" style={styles.title}>{t('getInTouch', 'Get in touch')}</Text>
            <Text style={styles.description}>{t('reachDesc')}</Text>
            <TextInput ref={inputRef} testID="help-contact-message" value={hasSentThisLogin ? sentMessage ?? '' : message}
              onChangeText={setMessage} multiline textAlignVertical="top" placeholder={t('typeMessage')}
              placeholderTextColor={MUTED} style={styles.message} editable={!hasSentThisLogin && !sending}
              accessibilityLabel={t('typeMessage')} />
            <Pressable testID="help-send" onPress={() => void onSendMessage()} accessibilityRole="button"
              accessibilityState={{disabled: hasSentThisLogin || sending, busy: sending}} disabled={hasSentThisLogin || sending}
              style={[styles.primary, (hasSentThisLogin || sending) && styles.disabled]}>
              <Text style={styles.actionText}>{hasSentThisLogin ? t('sent', 'Sent') : sending ? t('helpSending') : t('send', 'Send')}</Text>
            </Pressable>
            {hasSentThisLogin && <Text accessibilityLiveRegion="polite" style={styles.description}>{t('msgHasBeenSent')}</Text>}
            <Pressable onPress={() => void openUrl('https://scoutwise.ai')} accessibilityRole="link" style={styles.back}>
              <Text style={styles.actionText}>scoutwise.ai</Text><ChevronRight size={16} color={JADE} />
            </Pressable>
          </View>}

          {selected === 'account' && <>
            <View style={[styles.panel, styles.card]}>
              <Text accessibilityRole="header" style={styles.title}>{t('legal', 'Legal')}</Text>
              <Pressable testID="help-privacy" onPress={() => void openUrl(privacyUrl)} accessibilityRole="link" style={styles.linkRow}>
                <Text style={styles.guideTitle}>{t('privacyPolicy', 'Privacy Policy')}</Text><ChevronRight size={16} color={MUTED} />
              </Pressable>
              <Pressable testID="help-terms" onPress={() => void openUrl(termsUrl)} accessibilityRole="link" style={[styles.linkRow, styles.divider]}>
                <Text style={styles.guideTitle}>{t('termsOfUse', 'Terms of Use & EULA')}</Text><ChevronRight size={16} color={MUTED} />
              </Pressable>
            </View>
            <View style={[styles.panel, styles.card]}>
              <Text accessibilityRole="header" style={styles.title}>{t('accountSettings', 'Account Settings')}</Text>
              <Text style={styles.description}>{t('deleteIrreversible')}</Text>
              <Pressable testID="help-delete-account" onPress={onPressDelete} accessibilityRole="button" disabled={deleting}
                style={[styles.delete, deleting && styles.disabled]}>
                <Text style={styles.deleteText}>{t('deleteAccount', 'Delete account')}</Text>
              </Pressable>
            </View>
          </>}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const getModuleTheme = createThemedStyles(({ BG, CARD, CONTROL_LINE, DANGER, JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT }: ThemeColors) => ({
  JADE, MUTED,
  styles: StyleSheet.create({
    safe: { flex: 1, backgroundColor: BG },
    toolbar: { borderBottomWidth: 1, borderColor: LINE, paddingHorizontal: 14 },
    back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
    tabs: { flexDirection: 'row', backgroundColor: RAIL, borderBottomWidth: 1, borderColor: LINE, paddingHorizontal: 10 },
    tab: { flex: 1, minWidth: 0, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent', paddingHorizontal: 4 },
    selectedTab: { borderBottomColor: JADE },
    tabText: { color: MUTED, fontWeight: '600', fontSize: 13, textAlign: 'center' },
    actionText: { color: JADE, fontWeight: '600', fontSize: 13 },
    scroll: { flex: 1, minHeight: 0 },
    content: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: 14, paddingBottom: 28, gap: 12 },
    searchRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44, backgroundColor: CARD, borderWidth: 1, borderColor: CONTROL_LINE, borderRadius: 4 },
    search: { flex: 1, paddingHorizontal: 10, minHeight: 44, color: TEXT, fontSize: 14 },
    clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    group: { gap: 6 },
    groupTitle: { color: MUTED, fontSize: 12, fontWeight: '600' },
    panel: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    card: { padding: 12, gap: 10 },
    divider: { borderTopWidth: 1, borderColor: LINE },
    guideRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6 },
    selectedGuide: { backgroundColor: SELECTED },
    up: { transform: [{ rotate: '180deg' }] },
    guideTitle: { flex: 1, minWidth: 0, color: TEXT, fontSize: 14, fontWeight: '600' },
    guideBody: { padding: 10, gap: 8, borderTopWidth: 1, borderColor: LINE },
    summary: { color: TEXT, fontSize: 13, lineHeight: 20, fontWeight: '600' },
    description: { color: MUTED, fontSize: 13, lineHeight: 20 },
    title: { color: TEXT, fontSize: 16, fontWeight: '600' },
    message: { minHeight: 112, padding: 10, color: TEXT, borderRadius: 4, borderWidth: 1, borderColor: CONTROL_LINE, backgroundColor: CARD },
    primary: { minHeight: 44, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: LINE, backgroundColor: SELECTED },
    disabled: { opacity: .48 },
    linkRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 2, gap: 8 },
    delete: { minHeight: 44, paddingHorizontal: 10, alignSelf: 'flex-start', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: DANGER, backgroundColor: CARD },
    deleteText: { color: DANGER, fontSize: 13, fontWeight: '600' },
  }),
}));
