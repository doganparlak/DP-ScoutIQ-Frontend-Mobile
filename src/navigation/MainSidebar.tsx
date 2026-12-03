import ScoutWiseBrandMark from '@/components/ScoutWiseBrandMark';
import { useTutorial } from '@/components/Tutorial';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { BookOpenCheck,ChevronDown,CircleHelp,Compass,ClipboardList,CreditCard,Gem,GitCompareArrows,LayoutDashboard,Menu,UsersRound,X } from 'lucide-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import {
AccessibilityInfo,ActivityIndicator,Animated,Easing,findNodeHandle,
Keyboard,Modal,PanResponder,Pressable,ScrollView,StyleSheet,Text,
useWindowDimensions,View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';


const startItems = [
  { route: 'Profile', label: 'tabProfile', fallback: 'Panel', Icon: LayoutDashboard },
  { route: 'Chat', label: 'tabScoutWisePro', fallback: 'ScoutWise Pro', Icon: Gem },
] as const;

const workspaceItems = [
  { route: 'Portfolio', label: 'portfolioTitle', fallback: 'Portfolio', Icon: ClipboardList },
  { route: 'Matchup', label: 'compareWorkspace', fallback: 'Compare', Icon: GitCompareArrows },
] as const;

const engagementItems = [
  { route: 'Weekly', label: 'tabWeeklySearches', fallback: 'Weekly Searches' },
  { route: 'ScorePrediction', label: 'scorePredictionTitle', fallback: 'Score Prediction League' },
  { route: 'DailyScout', label: 'dailyScoutChallengeTitle', fallback: 'Player Discovery League' },
] as const;

const accountItems = [
  { route: 'ManagePlan', label: 'managePlan', fallback: 'Manage Plan', Icon: CreditCard },
  { route: 'HelpCenter', label: 'helpCenter', fallback: 'Help Center', Icon: CircleHelp },
] as const;

const portfolioTabs = [
  { route: 'Portfolio', label: 'portfolioPlayers', fallback: 'Players' },
  { route: 'TeamPortfolio', label: 'portfolioTeams', fallback: 'Teams' },
  { route: 'MatchPortfolio', label: 'portfolioMatches', fallback: 'Matches' },
] as const;

const comparisonTabs = [
  { route: 'Matchup', label: 'matchupWorkspace', fallback: 'Matchups' },
  { route: 'SimilarPlayers', label: 'similarPlayersWorkspace', fallback: 'Similar Players' },
] as const;

const exploreTabs = [
  { route: 'Strategy', label: 'portfolioPlayers', fallback: 'Players', secondary: 'SeasonData', secondaryLabel: 'seasonDataWorkspace' },
  { route: 'TeamPool', label: 'portfolioTeams', fallback: 'Teams', secondary: 'TeamAnalysis', secondaryLabel: 'teamAnalysisWorkspace' },
  { route: 'LeaguePool', label: 'exploreLeagues', fallback: 'Leagues', secondary: 'LeaguePerformance', secondaryLabel: 'leaguePerformanceWorkspace' },
  { route: 'MatchPool', label: 'portfolioMatches', fallback: 'Matches', secondary: null, secondaryLabel: '' },
] as const;

const items = [...startItems, ...exploreTabs, ...workspaceItems, ...engagementItems, ...accountItems];
type DrawerItem = (typeof items)[number];

type Props = BottomTabBarProps & { resolveChatAccess: () => Promise<boolean> };

export default function MainSidebar({ state, navigation, resolveChatAccess }: Props) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, TEXT, JADE, MUTED, themeColor} = themed;

  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const drawerWidth = Math.min(312, width - 44);
  const tutorial = useTutorial();
  const [visible, setVisible] = React.useState(false);
  const [exploreExpanded, setExploreExpanded] = React.useState(false);
  const [engagementExpanded, setEngagementExpanded] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [reduceMotion, setReduceMotion] = React.useState(false);
  const progress = React.useRef(new Animated.Value(0)).current;
  const menuRef = React.useRef<View>(null);
  const closeRef = React.useRef<View>(null);
  const mounted = React.useRef(true);
  const selecting = React.useRef(false);
  const currentRoute = state.routes[state.index].name;
  const inPortfolio = portfolioTabs.some(tab => tab.route === currentRoute);
  const exploreTab = exploreTabs.find(tab => tab.route === currentRoute || tab.secondary === currentRoute);
  const inCompare = comparisonTabs.some(tab => tab.route === currentRoute);
  const workspaceTabs = inPortfolio ? portfolioTabs : inCompare ? comparisonTabs : exploreTab ? exploreTabs : null;
  const workspaceTabId = inPortfolio ? 'portfolio' : inCompare ? 'compare' : 'explore';
  const nestedState = state.routes[state.index].state as { index?: number; routes?: Array<{ name: string }> } | undefined;
  const nestedRoute = nestedState?.routes?.[nestedState.index ?? 0]?.name;
  const accountRoute = currentRoute === 'Profile' ? accountItems.find(item => item.route === nestedRoute)?.route : undefined;
  const sectionRoute = accountRoute ?? (inPortfolio ? 'Portfolio' : inCompare ? 'Matchup' : exploreTab ? 'Strategy' : currentRoute);
  const currentItem = items.find(item => item.route === sectionRoute) ?? startItems[0];
  const tutorialPage = ({
    Profile: nestedRoute && nestedRoute !== 'MyProfile' ? null : 'panel',
    Chat: nestedRoute==='LegacyStrategy'?'proStrategy':nestedRoute==='ProMatchForecast'?'proForecast':nestedRoute==='ProPlans'?null:(tutorial.proGuidePage||'proWelcome'),
    Weekly: 'weekly',
    DailyScout: 'daily',
    ScorePrediction: 'scorePrediction',
    Strategy: 'playerPool',
    TeamPool: 'teamPool',
    LeaguePool: 'leaguePool',
    LeaguePerformance: 'leaguePerformance',
    MatchPool: tutorial.matchGuidePage,
    SeasonData: 'seasonData',
    Portfolio: 'playerPortfolio',
    TeamPortfolio: 'teamPortfolio',
    MatchPortfolio: 'matchPortfolio',
    Matchup: 'matchup',
    SimilarPlayers: 'similarPlayers',
    TeamAnalysis: 'teamAnalysis',
  } as Partial<Record<string, string | null>>)[currentRoute] ?? null;
  const inProWorkspace = currentRoute === 'Chat';
  const inEngagement = engagementItems.some(item => item.route === currentRoute);
  const inAccountTools = accountItems.some(item => item.route === sectionRoute);
  const useWorkspaceHeader = Boolean(workspaceTabs) || tutorialPage === 'panel' || inProWorkspace || inEngagement || inAccountTools;
  const proTitle = inProWorkspace
    ? nestedRoute === 'ProPlans' ? t('proPlanOptions', 'Pro Plans')
      : tutorialPage === 'proStrategy' ? t('strategyTitle', 'Team Strategy')
      : tutorialPage && !['proWelcome', 'proChat'].includes(tutorialPage) ? t(`${tutorialPage}GuideTitle`)
      : t('proWelcomeGuideTitle', 'ScoutWise Pro')
    : undefined;
  const tutorialFrame = 0;
  const previousRoute = React.useRef(currentRoute);

  React.useEffect(() => {
    if (previousRoute.current !== currentRoute && tutorial.active) {
      tutorial.closeTutorial();
    }
    previousRoute.current = currentRoute;
  }, [currentRoute, tutorial.active, tutorial.closeTutorial]);

  React.useEffect(() => {
    mounted.current = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted.current) setReduceMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { mounted.current = false; subscription.remove(); };
  }, []);

  const focus = (ref: React.RefObject<View | null>) => {
    const node = findNodeHandle(ref.current);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  };

  const close = React.useCallback(() => {
    Animated.timing(progress, {
      toValue: 0, duration: reduceMotion ? 0 : 180, useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && mounted.current) {
        setVisible(false);
        requestAnimationFrame(() => focus(menuRef));
      }
    });
  }, [progress, reduceMotion]);

  const swipe = React.useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) =>
      gesture.dx < -16 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dx < -45 || gesture.vx < -0.5) close();
    },
  }), [close]);

  const select = async (item: DrawerItem) => {
    if (selecting.current) return;
    const route = state.routes.find((entry) => entry.name === item.route);
    if (!route) return;
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (event.defaultPrevented) return;
    if (tutorial.active) tutorial.closeTutorial();
    if (item.route === 'Weekly' || item.route === 'DailyScout') {
      navigation.navigate(item.route, { visitKey: Date.now() });
      close();
      return;
    }
    const selectedRoute = 'secondary' in item || item.route === 'Matchup' ? currentRoute : sectionRoute;
    if (selectedRoute === item.route && item.route !== 'Chat') { close(); return; }

    if (item.route === 'Chat') {
      selecting.current = true;
      setPending(true);
      try {
        await resolveChatAccess();
        if (!mounted.current) return;
        navigation.navigate('Chat', {
          screen: 'ProHome',
        });
      } finally {
        selecting.current = false;
        if (mounted.current) setPending(false);
      }
    } else if (item.route === 'Profile') {
      navigation.navigate('Profile', { screen: 'MyProfile' });
    } else {
      navigation.navigate(item.route);
    }
    close();
  };

  function openMenu() {
    Keyboard.dismiss();
    progress.setValue(0);
    setExploreExpanded(Boolean(exploreTab));
    setEngagementExpanded(inEngagement);
    setVisible(true);
  }

  function renderItem(item: DrawerItem) {
    const active = item.route === (exploreTab?.route ?? sectionRoute);
    const Icon = 'Icon' in item ? item.Icon : null;
    return (
      <Pressable key={item.route} testID={`navigation-${item.route}`} accessibilityRole="button"
        accessibilityState={{ selected: active, disabled: pending }} disabled={pending}
        onPress={() => { void select(item); }}
        style={({ pressed }) => [styles.navItem, !Icon && styles.childItem, active && styles.activeItem, pressed && styles.pressed]}>
        {active && <View style={styles.activeMarker} />}
        {Icon && <Icon size={19} strokeWidth={1.8} color={active ? JADE : MUTED} />}
        <Text style={[styles.navLabel, active && styles.activeLabel]}>{t(item.label, item.fallback)}</Text>
        {pending && item.route === 'Chat' && <ActivityIndicator size="small" color={JADE} />}
      </Pressable>
    );
  }

  function renderGroup({ testID, label, Icon, inGroup, expanded, toggle, children, separated = false }: {
    testID: string; label: string; Icon: typeof Compass; inGroup: boolean; expanded: boolean;
    toggle: () => void; children: readonly DrawerItem[]; separated?: boolean;
  }) {
    const active = inGroup && !expanded;
    return (
      <View style={separated && styles.groupSeparator}>
        <Pressable testID={testID} accessibilityRole="button"
          accessibilityState={{ expanded, disabled: pending }}
          disabled={pending} onPress={toggle}
          style={({ pressed }) => [styles.navItem, active && styles.activeItem, pressed && styles.pressed]}>
          {active && <View style={styles.activeMarker} />}
          <Icon size={19} strokeWidth={1.8} color={inGroup ? JADE : MUTED} />
          <Text style={[styles.navLabel, active && styles.activeLabel]}>{label}</Text>
          <ChevronDown size={16} color={MUTED} style={expanded && styles.chevronUp} />
        </Pressable>
        {expanded && children.map(renderItem)}
      </View>
    );
  }

  return (
    <View style={[styles.headerSafe, useWorkspaceHeader && styles.portfolioHeaderSafe, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]}>
      <View style={[styles.header, useWorkspaceHeader && styles.portfolioHeader]}>
        <Pressable
          ref={menuRef}
          testID="navigation-menu"
          accessibilityRole="button"
          accessibilityLabel={t('navigationOpen', 'Open navigation menu')}
          accessibilityState={{ expanded: visible }}
          onPress={openMenu}
          style={({ pressed }) => [styles.iconButton, useWorkspaceHeader && styles.portfolioHeaderAction, pressed && styles.pressed]}
        >
          <Menu size={23} color={TEXT} />
        </Pressable>
        <View style={styles.headerTitle}>
          {!useWorkspaceHeader && <Text style={styles.wordmark} maxFontSizeMultiplier={1.3}>SCOUT<Text style={styles.green}>WISE</Text></Text>}
          <Text style={useWorkspaceHeader ? styles.portfolioHeaderTitle : styles.currentSection}
            numberOfLines={1} maxFontSizeMultiplier={1.3} adjustsFontSizeToFit={inProWorkspace || inEngagement} minimumFontScale={0.8}>
            {proTitle ?? (exploreTab ? t('exploreTitle', 'Explore') : t(currentItem.label, currentItem.fallback))}
          </Text>
        </View>
        {tutorialPage && (
          <Pressable
            accessibilityRole="button"
            testID="open-page-guide"
            accessibilityLabel={t('pageTutorialOpen', 'Open page guide')}
            accessibilityState={{ expanded: tutorial.active && tutorial.activePage === tutorialPage }}
            onPress={() => {
              if (tutorial.active && tutorial.activePage === tutorialPage) {
                tutorial.closeTutorial();
                return;
              }
              tutorial.openPageTutorial(tutorialPage, tutorialFrame);
            }}
            style={({ pressed }) => [
              styles.tutorialButton,
              useWorkspaceHeader && styles.portfolioHeaderAction,
              tutorial.active && tutorial.activePage === tutorialPage && styles.tutorialButtonActive,
              pressed && styles.pressed,
            ]}
          >
            {useWorkspaceHeader
              ? <Text style={styles.portfolioTabLabel}>{t('portfolioGuide', 'Guide')}</Text>
              : <BookOpenCheck size={20} color={tutorial.active && tutorial.activePage === tutorialPage ? themeColor('#4ADE80', 'text') : themeColor('#A4B2A9', 'text')} />}
          </Pressable>
        )}
        {!useWorkspaceHeader && <ScoutWiseBrandMark style={styles.headerLogo} accessible={false} />}
      </View>

      {workspaceTabs && (
        <View style={styles.portfolioTabs} accessibilityRole="tablist">
          {workspaceTabs.map(tab => {
            const active = tab.route === currentRoute || tab.route === exploreTab?.route;
            return (
              <Pressable
                key={tab.route}
                testID={`${workspaceTabId}-tab-${tab.route}`}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  if (tab.route === currentRoute) return;
                  Keyboard.dismiss();
                  navigation.navigate(tab.route);
                }}
                style={({ pressed }) => [styles.portfolioTab, active && styles.portfolioTabActive, pressed && styles.pressed]}
              >
                <Text style={[styles.portfolioTabLabel, active && styles.portfolioTabLabelActive]}>
                  {t(tab.label, tab.fallback)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {exploreTab?.secondary && (exploreTab.secondary !== 'SeasonData' || currentRoute === 'SeasonData') && (
        <View style={styles.relatedBar}>
          <Pressable
            testID={`explore-related-${exploreTab.secondary}`}
            accessibilityRole="button"
            accessibilityState={{ selected: currentRoute === exploreTab.secondary }}
            onPress={() => { if (exploreTab.secondary) navigation.navigate(exploreTab.secondary === currentRoute ? exploreTab.route : exploreTab.secondary); }}
            style={({ pressed }) => [styles.relatedAction, pressed && styles.pressed]}
          >
            <Text style={styles.relatedLabel}>
              {currentRoute === 'SeasonData'
                ? t('backToPlayers', 'Back to Players')
                : currentRoute === exploreTab.secondary ? t(exploreTab.label, exploreTab.fallback) : t(exploreTab.secondaryLabel)}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Tear down the native presentation after the close animation so it cannot intercept taps. */}
      {visible && <Modal
        visible
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={close}
        onShow={() => {
          Animated.timing(progress, {
            toValue: 1, duration: reduceMotion ? 0 : 240,
            easing: Easing.out(Easing.cubic), useNativeDriver: true,
          }).start(() => focus(closeRef));
        }}
      >
        <View style={styles.overlay} accessibilityViewIsModal onAccessibilityEscape={close}>
          <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: progress }]}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel={t('navigationClose', 'Close navigation menu')}
              testID="navigation-backdrop"
            />
          </Animated.View>
          <Animated.View
            {...swipe.panHandlers}
            style={[styles.drawer, {
              width: drawerWidth,
              paddingTop: insets.top + 12,
              paddingBottom: Math.max(insets.bottom, 10),
              paddingLeft: Math.max(insets.left, 10),
              transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-drawerWidth, 0] }) }],
            }]}
          >
            <View style={styles.drawerHeading}>
              <View style={styles.drawerBrand}>
                <ScoutWiseBrandMark style={styles.brandMark} />
                <Text style={styles.drawerWordmark} maxFontSizeMultiplier={1.2}>ScoutWise</Text>
              </View>
              <Pressable
                ref={closeRef}
                testID="navigation-close"
                accessibilityRole="button"
                accessibilityLabel={t('navigationClose', 'Close navigation menu')}
                onPress={close}
                style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
              >
                <X size={22} color={TEXT} />
              </Pressable>
            </View>
            <ScrollView style={styles.menuScroll} contentContainerStyle={styles.links} showsVerticalScrollIndicator={false}>
              {startItems.map(renderItem)}
              {renderGroup({
                testID: 'navigation-explore', label: t('exploreTitle', 'Explore'), Icon: Compass,
                inGroup: Boolean(exploreTab), expanded: exploreExpanded,
                toggle: () => setExploreExpanded(expanded => !expanded), children: exploreTabs,
              })}
              {workspaceItems.map(renderItem)}
              {renderGroup({
                testID: 'navigation-engagement', label: t('interactionCenter', 'Interaction Center'), Icon: UsersRound,
                inGroup: inEngagement, expanded: engagementExpanded,
                toggle: () => setEngagementExpanded(expanded => !expanded), children: engagementItems, separated: true,
              })}
            </ScrollView>
            <View style={styles.footer}>{accountItems.map(renderItem)}</View>
          </Animated.View>
        </View>
      </Modal>}
    </View>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {ACCENT, BG, JADE, LINE, MUTED, RAIL, SELECTED, TEXT, themeColor} = colors;

  const styles = StyleSheet.create({
  headerSafe: { backgroundColor: BG, borderBottomWidth: 1, borderBottomColor: themeColor('rgba(22,163,74,0.2)', 'border') },
  header: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  iconButton: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, borderColor: themeColor('rgba(22,163,74,0.3)', 'border'), backgroundColor: themeColor('#18251C', 'surface'), alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, gap: 3 },
  tutorialButton: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, borderColor: themeColor('rgba(126,148,135,.25)', 'border'), backgroundColor: themeColor('rgba(255,255,255,.035)', 'surface'), alignItems: 'center', justifyContent: 'center' },
  tutorialButtonActive: { borderColor: themeColor('rgba(22,163,74,.62)', 'border'), backgroundColor: themeColor('rgba(22,163,74,.14)', 'surface') },
  wordmark: { color: TEXT, fontSize: 19, fontWeight: '900', letterSpacing: 0.4 },
  green: { color: ACCENT },
  currentSection: { color: themeColor('#A4B2A9', 'text'), fontSize: 12, fontWeight: '600' },
  portfolioHeaderSafe: { backgroundColor: RAIL, borderBottomColor: LINE },
  portfolioHeader: { minHeight: 62, paddingVertical: 6, gap: 8 },
  portfolioHeaderTitle: { color: TEXT, fontSize: 24, fontWeight: '700', letterSpacing: -0.5 },
  portfolioHeaderAction: { width: 'auto', minWidth: 44, height: 44, paddingHorizontal: 8, borderRadius: 0, borderWidth: 0, backgroundColor: 'transparent' },
  portfolioTabs: { flexDirection: 'row', paddingHorizontal: 16, backgroundColor: RAIL },
  portfolioTab: { flex: 1, minHeight: 44, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  portfolioTabActive: { borderBottomColor: JADE },
  portfolioTabLabel: { color: MUTED, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  portfolioTabLabelActive: { color: TEXT },
  relatedBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: LINE },
  relatedAction: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  relatedLabel: { color: JADE, fontSize: 13, fontWeight: '600' },
  headerLogo: { width: 52, height: 52 },
  overlay: { flex: 1 },
  scrim: { backgroundColor: themeColor('rgba(0,0,0,0.65)', 'surface') },
  drawer: { flex: 1, backgroundColor: RAIL, paddingRight: 10, borderRightWidth: 1, borderColor: LINE },
  drawerHeading: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 8, borderBottomWidth: 1, borderColor: LINE },
  drawerBrand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMark: { width: 27, height: 27 },
  drawerWordmark: { color: TEXT, fontSize: 18, fontWeight: '700', flexShrink: 1 },
  closeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  menuScroll: { flex: 1, minHeight: 0 },
  links: { paddingTop: 8, paddingBottom: 8, gap: 2 },
  navItem: { minHeight: 46, paddingHorizontal: 10, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  childItem: { minHeight: 44, paddingLeft: 39 },
  groupSeparator: { marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderColor: LINE },
  chevronUp: { transform: [{ rotate: '180deg' }] },
  activeItem: { backgroundColor: SELECTED },
  activeMarker: { position: 'absolute', left: 0, top: 8, bottom: 8, width: 2, backgroundColor: JADE },
  navLabel: { flex: 1, minWidth: 0, color: TEXT, fontSize: 14, fontWeight: '600' },
  activeLabel: { color: JADE },
  footer: { paddingTop: 6, borderTopWidth: 1, borderColor: LINE },
  pressed: { opacity: 0.65 },
  disabled: { opacity: 0.4 },
});
  return {TEXT, JADE, MUTED, styles, themeColor};
});
