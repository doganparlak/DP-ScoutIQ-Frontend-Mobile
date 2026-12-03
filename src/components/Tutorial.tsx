import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import {
ArrowDown,ArrowLeft,ArrowRight,ArrowUp,BarChart3,BookMarked,
CalendarSearch,ChartNoAxesCombined,ClipboardList,ClipboardPenLine,Compass,Database,
GitCompareArrows,
Goal,
LayoutDashboard,MessageSquareText,Search,Shield,ShieldCheck,
Table2,Target,
Trophy,UserRound,UsersRound,X,
} from 'lucide-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator,Modal,Pressable,ScrollView,StyleSheet,Text,View,type ScrollViewProps } from 'react-native';

import { useFocusEffect } from '@react-navigation/native';

import { getMe,updateTutorialCompletion } from '@/services/api';

export type PlayerPoolTutorialStep =
  | 'worldCupMode'
  | 'weeklyPopularButton'
  | 'weeklyPopularList'
  | 'filters'
  | 'search'
  | 'candidates'
  | 'card'
  | 'revealPotential'
  | 'revealForm'
  | 'addPortfolio'
  | 'addYamalToMatchup'
  | 'viniciusReady'
  | 'addViniciusToMatchup'
  | 'launchMatchup'
  | 'comparison';

export type ScoutWiseTutorialStep =
  | 'setStrategy'
  | 'startChat'
  | 'chatInput'
  | 'chatResponse';

export type ProfileTutorialStep =
  | 'intro'
  | 'dailyScout'
  | 'watchlist'
  | 'report'
  | 'filters'
  | 'lineup'
  | 'lineupModal';

type TutorialStage = 'playerPool' | 'profile' | 'scoutwise' | 'done';

type TutorialContextValue = {
  active: boolean;
  stage: TutorialStage;
  postTutorialReady: boolean;
  playerPoolStep: PlayerPoolTutorialStep;
  profileStep: ProfileTutorialStep;
  scoutWiseStep: ScoutWiseTutorialStep;
  activationKey: number;
  activePage: string | null;
  activeFrame: number;
  matchGuidePage: string;
  setMatchGuidePage: React.Dispatch<React.SetStateAction<string>>;
  proGuidePage: string | null;
  setProGuidePage: React.Dispatch<React.SetStateAction<string | null>>;
  setPlayerPoolStep: (step: PlayerPoolTutorialStep) => void;
  setProfileStep: (step: ProfileTutorialStep) => void;
  setScoutWiseStep: (step: ScoutWiseTutorialStep) => void;
  moveToProfile: () => void;
  moveToScoutWise: () => void;
  openPageTutorial: (page: string, frame?: number) => void;
  closeTutorial: () => void;
  activateTutorial: () => Promise<void>;
  completeTutorial: () => Promise<void>;
  skipTutorial: () => Promise<void>;
};

type Guide = {
  page: string;
  route: string;
  nestedRoute?: string;
  title: string;
  Icon: React.ComponentType<any>;
  summary: string;
  details: string[];
};

const TutorialContext = React.createContext<TutorialContextValue | null>(null);
type EmbeddedGuideValue = {
  active: boolean;
  current: Guide;
  frameIndex: number;
  frameTotal: number;
  previous: () => void;
  next: () => void;
  finish: () => void;
};
const EmbeddedGuideContext = React.createContext<EmbeddedGuideValue | null>(null);

export function TutorialProvider({ children }: { children: React.ReactNode }) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, JADE} = themed;

  const [active, setActive] = React.useState(false);
  const [matchGuidePage,setMatchGuidePage]=React.useState('matchDaily');
  const [proGuidePage,setProGuidePage]=React.useState<string|null>(null);
  const [postTutorialReady] = React.useState(false);
  const [stage, setStage] = React.useState<TutorialStage>('done');
  const [playerPoolStep, setPlayerPoolStep] = React.useState<PlayerPoolTutorialStep>('filters');
  const [profileStep, setProfileStep] = React.useState<ProfileTutorialStep>('intro');
  const [scoutWiseStep, setScoutWiseStep] = React.useState<ScoutWiseTutorialStep>('setStrategy');
  const [activationKey, setActivationKey] = React.useState(0);
  const [guideIndex, setGuideIndex] = React.useState(0);
  const [welcomeVisible, setWelcomeVisible] = React.useState(false);
  const [welcomeSaving, setWelcomeSaving] = React.useState(false);
  const { t } = useTranslation();

  React.useEffect(() => {
    let active = true;
    getMe()
      .then(profile => {
        if (active) setWelcomeVisible(profile.tutorialCompleted !== true);
      })
      .catch(error => {
        console.log('LOAD TUTORIAL COMPLETION ERROR:', error?.message ?? error);
        if (active) setWelcomeVisible(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const guides = React.useMemo<Guide[]>(() => [
    { page: 'panel', route: 'Profile', title: t('tabProfile', 'Panel'), Icon: LayoutDashboard, summary: t('helpGuidePanelSummary'), details: [t('helpGuidePanel1'), t('helpGuidePanel2'), t('helpGuidePanel3')] },
    { page: 'proChat', route: 'Chat', nestedRoute: 'ProHome', title: t('tabScoutWisePro', 'ScoutWise Pro'), Icon: MessageSquareText, summary: t('tutorialProChatSummary'), details: [] },
    { page: 'proWelcome', route: 'Chat', nestedRoute: 'ProHome', title: t('proWelcomeGuideTitle'), Icon: MessageSquareText, summary: t('proWelcomeGuideStep1'), details: [] },
    { page: 'proForecast', route: 'Chat', nestedRoute: 'ProMatchForecast', title: t('proForecastGuideTitle'), Icon: ChartNoAxesCombined, summary: t('proForecastGuideStep1'), details: [] },
    { page: 'proForecast', route: 'Chat', nestedRoute: 'ProMatchForecast', title: t('proForecastGuideTitle'), Icon: ChartNoAxesCombined, summary: t('proForecastGuideStep2'), details: [] },
    { page: 'proDirect', route: 'Chat', nestedRoute: 'ProHome', title: t('proDirectGuideTitle'), Icon: Search, summary: t('proDirectGuideStep1'), details: [] },
    { page: 'proDirect', route: 'Chat', nestedRoute: 'ProHome', title: t('proDirectGuideTitle'), Icon: Search, summary: t('proDirectGuideStep2'), details: [] },
    { page: 'proDiscovery', route: 'Chat', nestedRoute: 'ProHome', title: t('proDiscoveryGuideTitle'), Icon: Compass, summary: t('proDiscoveryGuideStep1'), details: [] },
    { page: 'proDiscovery', route: 'Chat', nestedRoute: 'ProHome', title: t('proDiscoveryGuideTitle'), Icon: Compass, summary: t('proDiscoveryGuideStep2'), details: [] },
    { page: 'proInspect', route: 'Chat', nestedRoute: 'ProHome', title: t('proInspectGuideTitle'), Icon: UserRound, summary: t('proInspectGuideStep1'), details: [] },
    { page: 'proInspect', route: 'Chat', nestedRoute: 'ProHome', title: t('proInspectGuideTitle'), Icon: UserRound, summary: t('proInspectGuideStep2'), details: [] },
    { page: 'proSimilar', route: 'Chat', nestedRoute: 'ProHome', title: t('proSimilarGuideTitle'), Icon: UsersRound, summary: t('proSimilarGuideStep1'), details: [] },
    { page: 'proSimilar', route: 'Chat', nestedRoute: 'ProHome', title: t('proSimilarGuideTitle'), Icon: UsersRound, summary: t('proSimilarGuideStep2'), details: [] },
    { page: 'proFit', route: 'Chat', nestedRoute: 'ProHome', title: t('proFitGuideTitle'), Icon: Target, summary: t('proFitGuideStep1'), details: [] },
    { page: 'proTeamFit', route: 'Chat', nestedRoute: 'ProHome', title: t('proTeamFitGuideTitle'), Icon: Shield, summary: t('proTeamFitGuideStep1'), details: [] },
    { page: 'proTeamFit', route: 'Chat', nestedRoute: 'ProHome', title: t('proTeamFitGuideTitle'), Icon: Shield, summary: t('proTeamFitGuideStep2'), details: [] },
    { page: 'proLeagueFit', route: 'Chat', nestedRoute: 'ProHome', title: t('proLeagueFitGuideTitle'), Icon: Trophy, summary: t('proLeagueFitGuideStep1'), details: [] },
    { page: 'proLeagueFit', route: 'Chat', nestedRoute: 'ProHome', title: t('proLeagueFitGuideTitle'), Icon: Trophy, summary: t('proLeagueFitGuideStep2'), details: [] },
    { page: 'proStrategyFit', route: 'Chat', nestedRoute: 'ProHome', title: t('proStrategyFitGuideTitle'), Icon: ClipboardPenLine, summary: t('proStrategyFitGuideStep1'), details: [] },
    { page: 'proStrategyFit', route: 'Chat', nestedRoute: 'ProHome', title: t('proStrategyFitGuideTitle'), Icon: ClipboardPenLine, summary: t('proStrategyFitGuideStep2'), details: [] },
    { page: 'proStrategy', route: 'Chat', nestedRoute: 'LegacyStrategy', title: t('proStrategyGuideTitle'), Icon: ClipboardPenLine, summary: t('proStrategyGuideStep1'), details: [] },
    { page: 'weekly', route: 'Weekly', title: t('tabWeeklySearches', 'Weekly Popular Players'), Icon: Search, summary: t('helpGuideWeeklySummary'), details: [t('helpGuideWeekly1'), t('helpGuideWeekly2')] },
    { page: 'daily', route: 'DailyScout', title: t('dailyScoutChallengeTitle'), Icon: Target, summary: t('discoveryGuideDaily'), details: [] },
    { page: 'daily', route: 'DailyScout', title: t('scorePredictionRankingTitle'), Icon: Trophy, summary: t('discoveryGuideRankings'), details: [] },
    { page: 'scorePrediction', route: 'ScorePrediction', title: t('scorePredictionTitle'), Icon: Goal, summary: t('scorePredictionGuide1'), details: [] },
    { page: 'scorePrediction', route: 'ScorePrediction', title: t('scorePredictionRankingTitle'), Icon: Trophy, summary: t('scorePredictionGuide2'), details: [] },
    { page: 'playerPool', route: 'Strategy', title: t('tabPlayerPool', 'Player Pool'), Icon: UserRound, summary: t('tutorialPlayerPoolSearch'), details: [] },
    { page: 'playerPool', route: 'Strategy', title: t('playerCard', 'Player Card'), Icon: UserRound, summary: t('tutorialPlayerPoolCard'), details: [] },
    { page: 'playerPool', route: 'Strategy', title: t('matchupWorkspace', 'Matchups'), Icon: GitCompareArrows, summary: t('tutorialPlayerPoolMatchup'), details: [] },
    { page: 'teamPool', route: 'TeamPool', title: t('teamPoolWorkspace', 'Team Pool'), Icon: Shield, summary: t('tutorialTeamPoolSearch'), details: [t('helpGuideTeamPool4')] },
    { page: 'teamPool', route: 'TeamPool', title: t('teamCard', 'Team Card'), Icon: Shield, summary: t('tutorialTeamPoolAnalyze'), details: [] },
    { page: 'leaguePool', route: 'LeaguePool', title: t('leaguePoolWorkspace', 'League Pool'), Icon: Trophy, summary: t('tutorialLeaguePoolSearch'), details: [] },
    { page: 'leaguePool', route: 'LeaguePool', title: t('matchupWorkspace', 'Matchups'), Icon: GitCompareArrows, summary: t('tutorialLeaguePoolMatchup'), details: [] },
    { page: 'matchDaily', route: 'MatchPool', title: t('matchDailyGuideTitle'), Icon: CalendarSearch, summary: t('tutorialMatchDailyBrowse'), details: [] },
    { page: 'matchDaily', route: 'MatchPool', title: t('matchDailyGuideTitle'), Icon: CalendarSearch, summary: t('tutorialMatchDailyActions'), details: [] },
    { page: 'matchTeam', route: 'MatchPool', title: t('matchTeamGuideTitle'), Icon: CalendarSearch, summary: t('tutorialMatchPoolSearch'), details: [] },
    { page: 'matchTeam', route: 'MatchPool', title: t('matchCard', 'Match Card'), Icon: CalendarSearch, summary: t('tutorialMatchPoolCard'), details: [] },
    { page: 'seasonData', route: 'SeasonData', title: t('careerHistory', 'Career History'), Icon: Database, summary: t('tutorialSeasonSearch'), details: [] },
    { page: 'seasonData', route: 'SeasonData', title: t('seasonRecordGuideHeading', 'Season Records'), Icon: Database, summary: t('tutorialSeasonHistory'), details: [] },
    { page: 'seasonData', route: 'SeasonData', title: t('seasonStatisticsGuideHeading', 'Season Statistics'), Icon: GitCompareArrows, summary: t('tutorialSeasonMatchup'), details: [] },
    { page: 'playerPortfolio', route: 'Portfolio', title: t('portfolioFilters'), Icon: Search, summary: t('tutorialPlayerPortfolioFilters'), details: [] },
    { page: 'playerPortfolio', route: 'Portfolio', title: t('portfolioSavedPlayers'), Icon: ClipboardList, summary: t('tutorialPlayerPortfolioSummary'), details: [] },
    { page: 'playerPortfolio', route: 'Portfolio', title: t('portfolioBuildLineup'), Icon: UsersRound, summary: t('tutorialPlayerPortfolioLineup'), details: [] },
    { page: 'teamPortfolio', route: 'TeamPortfolio', title: t('portfolioFilters'), Icon: Search, summary: t('tutorialTeamPortfolioFilters'), details: [] },
    { page: 'teamPortfolio', route: 'TeamPortfolio', title: t('teamCard', 'Team Card'), Icon: ShieldCheck, summary: t('tutorialTeamPortfolioRows'), details: [] },
    { page: 'matchPortfolio', route: 'MatchPortfolio', title: t('portfolioFilters'), Icon: Search, summary: t('helpGuideMatchPortfolio1'), details: [] },
    { page: 'matchPortfolio', route: 'MatchPortfolio', title: t('matchCard', 'Match Card'), Icon: BookMarked, summary: t('helpGuideMatchPortfolio2'), details: [] },
    { page: 'matchup', route: 'Matchup', title: t('matchupWorkspace', 'Matchups'), Icon: GitCompareArrows, summary: t('helpGuideMatchupSummary'), details: [t('helpGuideMatchup1')] },
    { page: 'matchup', route: 'Matchup', title: t('matchupWorkspace', 'Matchups'), Icon: GitCompareArrows, summary: t('helpGuideMatchup2'), details: [t('helpGuideMatchup3')] },
    { page: 'similarPlayers', route: 'SimilarPlayers', title: t('similarPlayersFiltersTitle'), Icon: Search, summary: t('tutorialSimilarPlayersFilters'), details: [] },
    { page: 'similarPlayers', route: 'SimilarPlayers', title: t('similarPlayersResultsTitle'), Icon: UsersRound, summary: t('tutorialSimilarPlayersResults'), details: [] },
    { page: 'teamAnalysis', route: 'TeamAnalysis', title: t('teamAnalysisWorkspace', 'Team Analysis Center'), Icon: BarChart3, summary: t('helpGuideTeamAnalysisSummary'), details: [t('helpGuideTeamAnalysis1'), t('helpGuideTeamAnalysis2')] },
    { page: 'teamAnalysis', route: 'TeamAnalysis', title: t('teamAnalysisWorkspace', 'Team Analysis Center'), Icon: BarChart3, summary: t('helpGuideTeamAnalysis3'), details: [] },
    { page: 'leaguePerformance', route: 'LeaguePerformance', title: t('leaguePerformanceGuideSearchTitle'), Icon: Table2, summary: t('tutorialLeaguePerformanceSearch'), details: [] },
    { page: 'leaguePerformance', route: 'LeaguePerformance', title: t('leaguePerformanceGuideStandingsTitle'), Icon: Table2, summary: t('tutorialLeaguePerformanceStandings'), details: [] },
  ], [t]);

  const current = guides[guideIndex] || guides[0];
  const frameIndices = guides.reduce<number[]>((items, guide, index) => guide.page === current?.page ? [...items, index] : items, []);
  const frameIndex = Math.max(0, frameIndices.indexOf(guideIndex));

  const closeTutorial = React.useCallback(() => {
    setActive(false);
    setStage('done');
  }, []);

  const openPageTutorial = React.useCallback((page: string, frame = 0) => {
    const indices = guides.reduce<number[]>((result, guide, index) =>
      guide.page === page ? [...result, index] : result, []);
    if (!indices.length) return;
    const target = indices[Math.max(0, Math.min(frame, indices.length - 1))];
    setGuideIndex(target);
    setActive(true);
    setStage('done');
    setActivationKey(key => key + 1);
  }, [guides]);

  const activateTutorial = React.useCallback(async () => {
    openPageTutorial('panel');
  }, [openPageTutorial]);

  const next = () => frameIndex >= frameIndices.length - 1
    ? closeTutorial()
    : setGuideIndex(frameIndices[frameIndex + 1]);
  const previous = () => {
    if (frameIndex > 0) setGuideIndex(frameIndices[frameIndex - 1]);
  };

  const value = React.useMemo<TutorialContextValue>(() => ({
    matchGuidePage, setMatchGuidePage, proGuidePage, setProGuidePage, active, activePage: active ? current.page : null, activeFrame: frameIndex, stage, postTutorialReady, playerPoolStep, profileStep, scoutWiseStep, activationKey,
    setPlayerPoolStep, setProfileStep, setScoutWiseStep,
    moveToProfile: () => setStage('done'),
    moveToScoutWise: () => setStage('done'),
    openPageTutorial,
    closeTutorial,
    activateTutorial,
    completeTutorial: async () => closeTutorial(),
    skipTutorial: async () => closeTutorial(),
  }), [matchGuidePage, proGuidePage, activateTutorial, activationKey, active, closeTutorial, current.page, frameIndex, openPageTutorial, playerPoolStep, postTutorialReady, profileStep, scoutWiseStep, stage]);

  const embeddedGuide = React.useMemo<EmbeddedGuideValue>(() => ({
    active, current, frameIndex, frameTotal: frameIndices.length, previous, next,
    finish: closeTutorial,
  }), [active, closeTutorial, current, frameIndex, frameIndices.length]);

  const completeWelcome = React.useCallback(async () => {
    if (welcomeSaving) return;
    setWelcomeSaving(true);
    try {
      await updateTutorialCompletion(true);
    } catch (error: any) {
      console.log('UPDATE TUTORIAL COMPLETION ERROR:', error?.message ?? error);
    } finally {
      setWelcomeVisible(false);
      setWelcomeSaving(false);
    }
  }, [welcomeSaving]);

  return <TutorialContext.Provider value={value}>
    <EmbeddedGuideContext.Provider value={embeddedGuide}>{children}</EmbeddedGuideContext.Provider>
    <Modal
      transparent
      visible={welcomeVisible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => void completeWelcome()}
    >
      <View style={styles.modalBackdrop}>
        <View testID="onboarding-welcome-dialog" style={styles.modalCard} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={styles.introTitle}>
            {t('tutorialWelcomeBeforeBrand')}<Text style={styles.introWise}>Wise</Text>{t('tutorialWelcomeAfterBrand')}
          </Text>
          <Text style={styles.introBody}>{t('tutorialWelcomeBody')}</Text>
          <Text style={styles.introGuideHintText}>{t('tutorialWelcomeGuideHint')}</Text>
          <Pressable
            accessibilityRole="button"
            disabled={welcomeSaving}
            onPress={() => void completeWelcome()}
            style={({ pressed }) => [styles.introWelcomeButton, (pressed || welcomeSaving) && styles.pressed]}
          >
            {welcomeSaving
              ? <ActivityIndicator size="small" color={JADE} />
              : <Text style={styles.introPrimaryText}>{t('tutorialWelcomeAction')}</Text>}
          </Pressable>
        </View>
      </View>
    </Modal>
  </TutorialContext.Provider>;
}

export function useTutorial() {
  const context = React.useContext(TutorialContext);
  if (!context) {
    throw new Error('useTutorial must be used inside TutorialProvider');
  }
  return context;
}

const GuideScrollContext=React.createContext<{scroll:React.RefObject<ScrollView|null>;content:React.RefObject<View|null>}|null>(null);
export const ProGuidedScrollView=React.forwardRef<ScrollView,ScrollViewProps>(function ProGuidedScrollView({children,contentContainerStyle,...props},forwardedRef){
  const scroll=React.useRef<ScrollView>(null),content=React.useRef<View>(null);
  React.useImperativeHandle(forwardedRef,()=>scroll.current!);
  const layout=StyleSheet.flatten(contentContainerStyle);
  const context=React.useMemo(()=>({scroll,content}),[]);
  // Android's edge stretch distorts the whole workspace when dragging past
  // the bottom. Keep the Pro content stationary at its scroll boundaries.
  return <GuideScrollContext.Provider value={context}><ScrollView overScrollMode="never" {...props} ref={scroll} contentContainerStyle={contentContainerStyle}><View ref={content} collapsable={false} style={{width:'100%',minWidth:0,gap:layout?.gap}}>{children}</View></ScrollView></GuideScrollContext.Provider>;
});
export function useProPageGuide(page:string){
  const {setProGuidePage,closeTutorial}=useTutorial();
  useFocusEffect(React.useCallback(()=>{
    setProGuidePage(page);
    return ()=>{setProGuidePage(current=>current===page?null:current);closeTutorial();};
  },[page,setProGuidePage,closeTutorial]));
}

export function useMatchPageGuide(page:string){
  const {setMatchGuidePage,closeTutorial}=useTutorial();
  useFocusEffect(React.useCallback(()=>{
    setMatchGuidePage(page);
    return ()=>{closeTutorial();};
  },[page,setMatchGuidePage,closeTutorial]));
}

export function TutorialPageGuide({ page, frame = 0, onShow, summaryLines = 3, enabled=true }: { page: string; frame?: number; onShow?: (y: number) => void; summaryLines?: number; enabled?: boolean }) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, ACCENT, JADE, MUTED, TEXT, themeColor} = themed;

  const guide = React.useContext(EmbeddedGuideContext);
  const guideScroll=React.useContext(GuideScrollContext),guideRef=React.useRef<View>(null);
  const { t } = useTranslation();
  if (!enabled || !guide?.active || guide.current.page !== page || guide.frameIndex !== frame) return null;
  const Icon = guide.current.Icon;
  const showProgress = page !== 'panel' || guide.frameTotal > 1;
  const portfolio = page === 'playerPortfolio' || page === 'teamPortfolio' || page === 'matchPortfolio';
  const workspaceGuide = portfolio || page.startsWith('pro') || ['panel', 'weekly', 'scorePrediction', 'daily', 'matchup', 'similarPlayers', 'playerPool', 'teamPool', 'leaguePool', 'matchDaily', 'matchTeam', 'seasonData', 'teamAnalysis', 'leaguePerformance'].includes(page);
  return <View
    testID={workspaceGuide ? `workspace-guide-${page}-${frame}` : undefined}
    ref={guideRef}
    style={[styles.embeddedGuideCard, workspaceGuide && styles.portfolioGuide]}
    onLayout={event => {
      if(onShow){onShow(event.nativeEvent.layout.y);return;}
      if(!guideScroll)return;
      requestAnimationFrame(()=>{
        const target=guideScroll.content.current;
        if(target)guideRef.current?.measureLayout(target,(_x,y)=>guideScroll.scroll.current?.scrollTo({y:Math.max(0,y-12),animated:true}),()=>{});
      });
    }}
  >
    {showProgress && <View style={styles.guideTrack}><View style={[styles.guideTrackFill, workspaceGuide && { backgroundColor: JADE }, { width: `${((guide.frameIndex + 1) / guide.frameTotal) * 100}%` }]} /></View>}
    <View style={styles.guideIdentity}>
      {!workspaceGuide && <View style={styles.guideIcon}><Icon size={20} color={ACCENT} /></View>}
      <View style={styles.guideTitleWrap}>
        <Text numberOfLines={1} style={styles.guideTitle}>{guide.current.title}</Text>
        {showProgress && <Text style={[styles.guideFrameCount, workspaceGuide && { color: JADE }]}>{guide.frameIndex + 1}/{guide.frameTotal}</Text>}
      </View>
      <Pressable accessibilityLabel={t('tutorialClose', 'Close guide')} onPress={guide.finish} hitSlop={6} style={({ pressed }) => [styles.guideCloseButton, workspaceGuide && styles.portfolioGuideClose, pressed && styles.pressed]}><X size={16} color={workspaceGuide ? MUTED : themeColor("#F87171", 'text')} /></Pressable>
    </View>
    <Text numberOfLines={workspaceGuide ? undefined : summaryLines} style={styles.guideSummary}>{guide.current.summary.split(/\b(PLUS|PRO)\b/g).map((part,index)=><Text key={index} style={part==='PRO'?{color:workspaceGuide ? JADE : ACCENT,fontWeight:'800'}:part==='PLUS'?{color:themeColor('#38BDF8','text'),fontWeight:'800'}:undefined}>{part}</Text>)}</Text>
    <View style={styles.guideActions}>
      <Pressable disabled={guide.frameIndex === 0} onPress={guide.previous} accessibilityLabel={t('tutorialPrevious', 'Previous')} style={({ pressed }) => [styles.guideBack, workspaceGuide && styles.portfolioGuideBack, guide.frameIndex === 0 && styles.guideDisabled, pressed && styles.pressed]}><ArrowLeft size={16} color={TEXT} /></Pressable>
      <Pressable testID={workspaceGuide ? "workspace-guide-next" : undefined} accessibilityRole="button" onPress={guide.next} style={({ pressed }) => [styles.guidePrimary, workspaceGuide && styles.portfolioGuidePrimary, pressed && styles.pressed]}><Text style={[styles.guidePrimaryText, workspaceGuide && styles.portfolioGuidePrimaryText]}>{guide.frameIndex === guide.frameTotal - 1 ? t('tutorialDone', 'Done') : t('tutorialNext', 'Next')}</Text><ArrowRight size={16} color={workspaceGuide ? JADE : themeColor("#07110B", 'onAccent')} /></Pressable>
    </View>
  </View>;
}

type TutorialHintProps = {
  visible: boolean;
  title: string;
  body: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  onSkipAll?: () => void;
  arrow?: 'up' | 'down' | 'none';
  targetLabel?: string;
  targetArrow?: 'up' | 'down';
  targetContent?: React.ReactNode;
};

export function TutorialHint({
  visible,
  title,
  body,
  actionLabel,
  onAction,
  onSkipAll,
  arrow = 'down',
  targetLabel,
  targetArrow,
  targetContent,
}: TutorialHintProps) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, ACCENT} = themed;

  const { t, i18n } = useTranslation();

  if (!visible) return null;

  const ArrowIcon = arrow === 'up' ? ArrowUp : ArrowDown;
  const TargetArrowIcon = (targetArrow ?? arrow) === 'up' ? ArrowUp : ArrowDown;
  const targetLabelUpper = targetLabel?.toLocaleUpperCase(
    i18n.language?.startsWith('tr') ? 'tr-TR' : undefined,
  );

  return (
    <View style={styles.hintWrap}>
      {arrow !== 'none' ? <ArrowIcon size={24} color={ACCENT} strokeWidth={2.4} /> : null}
      <View style={styles.hintCard}>
        <View style={styles.hintTopRow}>
          <Text style={styles.hintBadge}>{t('tutorialBadge', 'Tutorial')}</Text>
          {onSkipAll ? (
            <Pressable onPress={onSkipAll} hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}>
              <Text style={styles.hintSkipText}>{t('skipTutorial', 'Skip tutorial')}</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={styles.hintTitle}>{title}</Text>
        <Text style={styles.hintBody}>{body}</Text>
        {targetLabel || targetContent ? (
          <View style={styles.targetRow}>
            <TargetArrowIcon size={18} color={ACCENT} strokeWidth={2.5} />
            {targetContent ?? <Text style={styles.targetText}>{targetLabelUpper}</Text>}
          </View>
        ) : null}
        {actionLabel && onAction ? (
          <Pressable onPress={onAction} style={({ pressed }) => [styles.hintButton, pressed && styles.pressed]}>
            <Text style={styles.hintButtonText}>{actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function TutorialStrong({ children }: { children: React.ReactNode }) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles} = themed;

  return <Text style={styles.hintBodyStrong}>{children}</Text>;
}

type ProfileTutorialModalProps = {
  visible: boolean;
  onDone: () => void;
  onSkip: () => void;
};

export function ProfileTutorialModal({ visible, onDone, onSkip }: ProfileTutorialModalProps) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles} = themed;

  const { t } = useTranslation();

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onSkip}>
      <View style={styles.modalBackdrop}>
        <View testID="onboarding-panel-dialog" style={styles.modalCard} accessibilityViewIsModal>
          <View style={styles.modalHeader}>
            <Text style={styles.modalEyebrow}>{t('tutorialProfileEyebrow', 'Dashboard')}</Text>
            <Pressable testID="onboarding-panel-skip" accessibilityRole="button" onPress={onSkip} style={styles.modalSkip}>
              <Text style={styles.modalSkipText}>{t('skipTutorial', 'Skip tutorial')}</Text>
            </Pressable>
          </View>
          <Text accessibilityRole="header" style={styles.modalTitle}>{t('tutorialProfilePortfolioTitle', 'Your account and workspace')}</Text>
          <Text style={styles.modalBody}>
            {t(
              'tutorialProfilePortfolioBody',
              'Resume a recent search or open your main workspaces from Quick Access.',
            )}
          </Text>
          <Pressable accessibilityRole="button" onPress={onDone} style={({ pressed }) => [styles.modalButton, pressed && styles.pressed]}>
            <Text style={styles.modalButtonText}>{t('next', 'Next')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {ACCENT, JADE, LINE, MUTED, PANEL, SELECTED, TEXT, themeColor} = colors;

  const styles = StyleSheet.create({
  hintWrap: {
    alignItems: 'center',
    gap: 8,
    marginVertical: 2,
  },
  hintCard: {
    width: '100%',
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: PANEL,
    padding: 14,
  },
  hintTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
  },
  hintBadge: {
    alignSelf: 'flex-start',
    overflow: 'hidden',
    backgroundColor: SELECTED,
    color: JADE,
    fontSize: 11,
    fontWeight: '900',
    paddingHorizontal: 9,
    paddingVertical: 4,
    textTransform: 'uppercase',
  },
  hintSkipText: {
    color: MUTED,
    fontSize: 12,
    fontWeight: '900',
  },
  hintTitle: {
    color: JADE,
    fontSize: 15,
    fontWeight: '900',
  },
  hintBody: {
    marginTop: 6,
    color: TEXT,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 21,
  },
  hintBodyStrong: {
    color: JADE,
    fontWeight: '900',
  },
  targetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 10,
  },
  targetText: {
    color: JADE,
    fontSize: 13,
    fontWeight: '900',
  },
  hintButton: {
    alignSelf: 'flex-start',
    marginTop: 12,
    minHeight: 40,
    justifyContent: 'center',
    backgroundColor: SELECTED,
    borderWidth: 1,
    borderColor: JADE,
    paddingHorizontal: 16,
  },
  hintButtonText: {
    color: JADE,
    fontSize: 13,
    fontWeight: '900',
  },
  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
    backgroundColor: themeColor('rgba(0,0,0,0.72)', 'surface'),
  },
  portfolioGuide: { borderRadius: 0, borderColor: LINE, backgroundColor: PANEL },
  portfolioGuideClose: { borderRadius: 0, borderWidth: 0, backgroundColor: 'transparent', width: 44, height: 44 },
  portfolioGuideBack: { borderRadius: 0, width: 44, minHeight: 44 },
  portfolioGuidePrimary: { borderRadius: 0, minHeight: 44, backgroundColor: SELECTED },
  portfolioGuidePrimaryText: { color: JADE, fontSize: 12, fontWeight: '600' },
  embeddedGuideCard: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: themeColor('rgba(22,163,74,.5)', 'border'),
    backgroundColor: themeColor('#131D17', 'surface'),
    padding: 11,
    gap: 8,
  },
  guidePausedCard: { width: '100%', minHeight: 58, borderRadius: 15, borderWidth: 1, borderColor: themeColor('rgba(22,163,74,.36)', 'border'), backgroundColor: themeColor('#131D17', 'surface'), paddingHorizontal: 10, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 9 },
  guidePausedIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: themeColor('rgba(22,163,74,.12)', 'surface') },
  guidePausedCopy: { flex: 1, minWidth: 0, gap: 1 },
  guidePausedLabel: { color: MUTED, fontSize: 8, fontWeight: '900', letterSpacing: .8 },
  guidePausedTitle: { color: TEXT, fontSize: 13, lineHeight: 17, fontWeight: '800' },
  guideResume: { minHeight: 34, borderRadius: 11, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: ACCENT },
  guideResumeText: { color: themeColor('#07110B', 'onAccent'), fontSize: 10, fontWeight: '900' },
  guideCloseButton: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 9, borderWidth: 1, borderColor: themeColor('rgba(248,113,113,.42)', 'border'), backgroundColor: themeColor('rgba(248,113,113,.09)', 'surface') },
  guideTrack: { height: 3, borderRadius: 3, overflow: 'hidden', backgroundColor: themeColor('rgba(255,255,255,.07)', 'surface') },
  guideTrackFill: { height: '100%', borderRadius: 3, backgroundColor: ACCENT },
  guideIdentity: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  guideIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: themeColor('rgba(22,163,74,.38)', 'border'), backgroundColor: themeColor('rgba(22,163,74,.11)', 'surface') },
  guideTitleWrap: { flex: 1, minWidth: 0, gap: 1 },
  guideTitle: { color: TEXT, fontSize: 15, lineHeight: 19, fontWeight: '900' },
  guideFrameCount: { color: ACCENT, fontSize: 9, fontWeight: '800' },
  guideSummary: { color: themeColor('#DCE5DF', 'text'), fontSize: 12, lineHeight: 18, fontWeight: '600' },
  guideActions: { flexDirection: 'row', alignItems: 'stretch', gap: 6 },
  guideBack: { width: 36, minHeight: 35, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: LINE, borderRadius: 11 },
  guideSkip: { flex: 1, minHeight: 35, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: themeColor('rgba(22,163,74,.5)', 'border'), borderRadius: 11, paddingHorizontal: 5, backgroundColor: themeColor('rgba(22,163,74,.1)', 'surface') },
  guideSkipText: { color: themeColor('#B8C9BE', 'text'), fontSize: 9, fontWeight: '900' },
  guidePrimary: { flex: 1, minHeight: 35, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', borderRadius: 11, paddingHorizontal: 6, backgroundColor: ACCENT },
  guidePrimaryText: { color: themeColor('#07110B', 'onAccent'), fontSize: 10, fontWeight: '900' },
  guideDisabled: { opacity: .35 },
  modalCard: { width: '100%', maxWidth: 420, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL, padding: 16, gap: 8 },
  introTitle: { color: TEXT, fontSize: 21, lineHeight: 28, fontWeight: '600' },
  introWise: { color: JADE },
  introBody: { color: MUTED, fontSize: 14, lineHeight: 21 },
  introGuideHintText: { color: TEXT, fontSize: 13, lineHeight: 19, backgroundColor: SELECTED, padding: 10 },
  introWelcomeButton: { minHeight: 44, marginTop: 4, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: JADE, backgroundColor: SELECTED, paddingHorizontal: 12 },
  introPrimaryText: { color: JADE, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  modalEyebrow: { color: MUTED, fontSize: 13, fontWeight: '600', flexShrink: 1 },
  modalSkip: { minHeight: 44, paddingHorizontal: 6, justifyContent: 'center', flexShrink: 1 },
  modalSkipText: { color: JADE, fontSize: 13, fontWeight: '600' },
  modalTitle: { color: TEXT, fontSize: 19, lineHeight: 25, fontWeight: '600' },
  modalBody: { color: MUTED, fontSize: 14, lineHeight: 21 },
  modalButton: { alignSelf: 'flex-end', marginTop: 4, minHeight: 44, justifyContent: 'center',
    borderWidth: 1, borderColor: JADE, backgroundColor: SELECTED, paddingHorizontal: 14 },
  modalButtonText: { color: JADE, fontSize: 14, fontWeight: '600' },
  pressed: {
    opacity: 0.9,
  },
});
  return {ACCENT, JADE, LINE, MUTED, PANEL, TEXT, styles, themeColor};
});
