import InlineBannerSlot from '@/ads/InlineBannerSlot';
import BannerAdFreePrompt from './BannerAdFreePrompt';
import { useReportReward } from '@/ads/useReportReward';
import { comparisonSourceShortLabel } from '@/utils/comparisonSourceLabel';
import { matchupUpgrade } from '@/utils/matchupAccess';
import {
incrementMatchupLaunchCount,
shouldShowMatchupLaunchInterstitial,
} from "@/ads/adGating";
import { showInterstitialAndWaitSafely } from "@/ads/interstitial";
import { PlusProUpsellScreen } from '@/ads/PlusProUpsellScreen';
import { isAdFlowCancelled } from '@/ads/presentation';
import { useMatchup } from "@/context/MatchupContext";
import {
getMe,
type MatchupComparisonResponse,
type MatchupSource,
type Plan,
} from "@/services/api";
import { getSharedMatchupComparison } from "@/services/leaguePool";
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { preserveComparisonIdentity } from "@/utils/comparisonGroups";
import { useFocusEffect,useIsFocused,useNavigation } from "@react-navigation/native";
import { BadgeCheck } from "lucide-react-native";
import React from "react";
import { useTranslation } from "react-i18next";
import { Alert,Modal,Pressable,StyleSheet,Text,View } from "react-native";
import type { SearchResultRow } from "./CandidatePlayers";
import ComparisonModal from "./ComparisonModal";
import MatchupCenter from "./MatchupCenter";
import MatchupSelectionPanel from "./MatchupSelectionPanel";
import MatchupWorkspaceControls from "./MatchupWorkspaceControls";
import ReportRewardProvider from './ReportRewardProvider';
import RewardUnlockButton from './RewardUnlockButton';
import PlanManagementButton from './PlanManagementButton';
import { TutorialHint,TutorialPageGuide,useTutorial } from "./Tutorial";


export default function SharedMatchupCenter({
  workspace = false,
  tutorialOnShow,
}: {
  workspace?: boolean;
  tutorialOnShow?: (y: number) => void;
}) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, ACCENT} = themed;

  const tutorial = useTutorial();
  const isFocused = useIsFocused();
  const [isFree, setIsFree] = React.useState(false);
  const [bannerPrompt, setBannerPrompt] = React.useState(false);
  const [custom, setCustom] = React.useState(false);
  const [customRewardKey, setCustomRewardKey] = React.useState<string | null>(null);
  const [sources, setSources] = React.useState<Record<string, string[]>>({});
  const [sourceOptions, setSourceOptions] = React.useState<Record<string, MatchupSource[]>>({});
  const { t, i18n } = useTranslation();
  const tr = i18n.language.startsWith("tr");
  const sourceLabels = React.useMemo(() => Object.fromEntries(
    Object.entries(sources).map(([id, selected]) => [id, selected.length
      ? ([...new Set((sourceOptions[id] || []).filter(source => selected.includes(source.key)).map(comparisonSourceShortLabel))].join(' · ') || (tr ? 'Seçili veriler' : 'Selected data')) + (tr ? ' · Son 1 yıl' : ' · Last 1 year')
      : (tr ? 'Tüm veriler · Son 1 yıl' : 'All data · Last 1 year')]),
  ), [sources, sourceOptions, tr]);
  const navigation = useNavigation<any>();
  const shared = useMatchup();
  const [upgrade, setUpgrade] = React.useState<"three" | "four" | "custom" | null>(null);
  const upgradeRef = React.useRef(upgrade);
  upgradeRef.current = upgrade;
  const [launchPrompt, setLaunchPrompt] = React.useState(false);
  const launchPromptRef = React.useRef(false);
  const [adFallback, setAdFallback] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [data, setData] = React.useState<MatchupComparisonResponse | null>(
    null,
  );
  const request = React.useRef(0);
  const launchLock = React.useRef(false);
  const fallbackWait = React.useRef<((proceed: boolean) => void) | null>(null);
  useFocusEffect(
    React.useCallback(() => {
      let active = true;
      getMe()
        .then((me) => {
          if (!active) return;
          setIsFree(me.plan === "Free");
          if (me.plan !== "Pro Monthly" && me.plan !== "Pro Yearly") setCustom(false);
        })
        .catch(() => {});
      return () => {
        active = false;
        setIsFree(false);
        setBannerPrompt(false);
        fallbackWait.current?.(false); fallbackWait.current = null; setAdFallback(false);
        request.current++;
        setOpen(false);
        setUpgrade(null);
        setLaunchPrompt(false);
        launchPromptRef.current = false;
        setLoading(false);
      };
    }, [shared.mode, shared.setMode]),
  );
  const slotIdentity=shared.rows.map(row=>row?.id??'').join('|');
  React.useEffect(() => {
    request.current++;
    setOpen(false);
    setData(null);
    setUpgrade(null);
    setLaunchPrompt(false);
    launchPromptRef.current = false;
    setLoading(false);
  }, [slotIdentity, shared.mode, sources]);
  const entries = shared.rows
    .filter((row): row is SearchResultRow => !!row);
  const needsPlayers = entries.length < 2;
  const matchupKey = JSON.stringify(['matchup', shared.mode,
    entries.map(row => [row.id, row.player.entityType, row.player.meta?.sportmonksId, sources[row.id] ?? []])]);
  const rewardSection = upgrade === 'custom' ? 'custom' : launchPrompt ? 'launch' : undefined;
  const reward = useReportReward(matchupKey, rewardSection,
    workspace && !tutorial.active && navigation.isFocused());
  const rewardedLaunch = reward.isUnlocked('launch');
  const rewardedCustom = reward.isUnlocked('custom');
  const customEnabled = custom || (rewardedCustom && customRewardKey === matchupKey);
  const canWatch = !!rewardSection && reward.available && !reward.isUnlocked(rewardSection);
  React.useEffect(() => { if (canWatch && rewardSection) reward.prepare(rewardSection); }, [canWatch, rewardSection, reward]);
  const playerSources = [
    { key: 'players', label: tr ? 'Oyuncular' : 'Players', onPress: () => navigation.navigate('Strategy') },
    { key: 'leagues', label: tr ? 'Ligler' : 'Leagues', onPress: () => navigation.navigate('LeaguePool') },
    { key: 'portfolio', label: tr ? 'Portföy' : 'Portfolio', onPress: () => navigation.navigate('Portfolio') },
    { key: 'pro', label: 'ScoutWise Pro', onPress: () => navigation.navigate('Chat', { screen: 'ProHome' }) },
  ];
  const resolvePlan = async () => {
    try {
      const me = await getMe();
      const next: Plan =
        me.plan === "No Ads Monthly" ||
        me.plan === "Pro Monthly" ||
        me.plan === "Pro Yearly"
          ? me.plan
          : "Free";
      return next;
    } catch {
      Alert.alert(
        t("error", "Error"),
        t(
          "matchupPlanRetry",
          "Hesap bilgileri yüklenemedi. Lütfen tekrar deneyin.",
        ),
      );
      return null;
    }
  };
  const changeMode = async (mode: 2 | 3 | 4) => {
    if (mode === 2) {
      shared.setMode(mode);
      return;
    }
    const currentPlan = await resolvePlan();
    if (!currentPlan) return;
    if (mode === 3 && currentPlan === "Free") {
      setUpgrade("three");
      return;
    }
    if (
      mode === 4 &&
      currentPlan !== "Pro Monthly" &&
      currentPlan !== "Pro Yearly"
    ) {
      setUpgrade("four");
      return;
    }
    shared.setMode(mode);
  };
  const changeCustom = async (value: boolean) => {
    if (!value) {
      setCustom(false);
      setCustomRewardKey(null);
      return;
    }
    const version = request.current;
    const currentPlan = await resolvePlan();
    if (!currentPlan || version !== request.current || !navigation.isFocused()) return;
    if (currentPlan !== "Pro Monthly" && currentPlan !== "Pro Yearly") {
      if (rewardedCustom) setCustomRewardKey(matchupKey);
      else setUpgrade("custom");
      return;
    }
    setCustom(true);
  };
  const launch = async (justUnlocked = false) => {
    if (entries.length < 2 || loading) return;
    if (!workspace) {
      navigation.navigate("Matchup");
      return;
    }
    const version = request.current;
    const currentPlan = await resolvePlan();
    if (!currentPlan || launchLock.current || request.current !== version || !navigation.isFocused()) return;
    const requiredUpgrade = matchupUpgrade(entries.length, currentPlan);
    const viaReward = !!requiredUpgrade && (rewardedLaunch || justUnlocked);
    if (requiredUpgrade && !viaReward) {
      launchPromptRef.current = true;
      setLaunchPrompt(true);
      setUpgrade(requiredUpgrade);
      return;
    }
    launchLock.current = true;
    const id = ++request.current;
    setLoading(true);
    setError(null);
    setData(null);
    try {
      if (
        !viaReward && currentPlan === "Free" &&
        !tutorial.active &&
        shouldShowMatchupLaunchInterstitial(await incrementMatchupLaunchCount())
      ) {
        if (!(await showInterstitialAndWaitSafely({ action: 'matchup_launch', isActive: () => id === request.current && navigation.isFocused() }))) {
          const proceed = await new Promise<boolean>(resolve => { fallbackWait.current = resolve; setAdFallback(true); });
          if (!proceed) return;
        }
      }
      if (id !== request.current || !navigation.isFocused()) return;
      setOpen(true);
      const next = await getSharedMatchupComparison(entries, false, sources);
      if (id === request.current) {
        setData(next);
        const resultRows=[next.player1,next.player2,next.player3,next.player4];
        shared.refresh(entries.map((entry,index)=>{
          if(entry.player.entityType==='league'||entry.player.entityType==='season')return entry;
          const meta=resultRows[index]?.player.meta;
          return {...entry,player:{...entry.player,meta:{...entry.player.meta,potential:meta?.potential??entry.player.meta?.potential,form:meta?.form??entry.player.meta?.form}}};
        }));
        if (tutorial.active && tutorial.stage === "playerPool")
          tutorial.setPlayerPoolStep("comparison");
      }
    } catch (e: any) {
      if (isAdFlowCancelled(e)) return;
      if (id === request.current) {
        setOpen(true);
        setError(String(e?.message || e));
      }
    } finally {
      launchLock.current = false;
      if (id === request.current) setLoading(false);
    }
  };
  const closeUpgrade = () => {
    upgradeRef.current = null;
    launchPromptRef.current = false;
    setLaunchPrompt(false);
    setUpgrade(null);
  };
  const openPlans = () => {
    closeUpgrade();
    setTimeout(() => navigation.navigate("Profile", {screen: "ManagePlan"}), 350);
  };
  const launchAfterReward = () => {
    const version = request.current;
    closeUpgrade();
    setTimeout(() => {
      if (version === request.current && navigation.isFocused()) void launch(true);
    }, 450);
  };
  const completeReward = () => {
    if (rewardSection === 'custom') {
      setCustomRewardKey(matchupKey);
      closeUpgrade();
    } else launchAfterReward();
  };
  const watchToUnlock = async () => {
    if (!rewardSection) return;
    const version = request.current;
    const active = () => version === request.current &&
      (rewardSection === 'custom' ? upgradeRef.current === 'custom' : launchPromptRef.current);
    if (await reward.watch(rewardSection, rewardSection, active)) completeReward();
  };
  const dismissUnavailable = () => {
    if (reward.claimUnavailableReward()) completeReward();
  };
  const comparisonRow = (index: number) => {
    const fetched =
      [data?.player1, data?.player2, data?.player3, data?.player4][index] ??
      shared.rows[index];
    const slot = shared.rows[index];
    if (!fetched || !slot || fetched.player.entityType === "league")
      return fetched ?? null;
    return {
      ...fetched,
      player: preserveComparisonIdentity(fetched.player, {...slot.player,meta:{...slot.player.meta,potential:fetched.player.meta?.potential??slot.player.meta?.potential,form:fetched.player.meta?.form??slot.player.meta?.form}}),
    };
  };
  const showBanner = workspace && isFocused && isFree && !tutorial.active;
  const playerTutorial = tutorial.active && tutorial.stage === 'playerPool';
  return (
    <>
      {workspace && <TutorialPageGuide page="matchup" frame={0} onShow={tutorialOnShow} />}
      {workspace && playerTutorial && <TutorialHint
        visible={tutorial.playerPoolStep === 'launchMatchup'}
        title={t('tutorialLaunchMatchupTitle', 'Launch the matchup')}
        body={t('tutorialLaunchMatchupBody', 'Both players are ready. Launch the comparison.')}
        onSkipAll={() => void tutorial.skipTutorial()}
        targetLabel={tr ? 'Karşılaştır' : 'Compare'}
        arrow="down"
      />}
      {workspace ? (
        <MatchupSelectionPanel
          rows={shared.rows}
          sources={sourceLabels}
          onRemove={shared.removeAt}
          onCompare={() => void launch()}
          removeLocked={playerTutorial}
          compareLocked={playerTutorial && tutorial.playerPoolStep !== 'launchMatchup'}
          loading={loading}
          tr={tr}
          shortcuts={playerSources}
          controls={!needsPlayers && <MatchupWorkspaceControls
            rows={shared.rows}
            mode={shared.mode}
            onMode={changeMode}
            hideModeSwitch
            custom={customEnabled}
            onCustom={value => void changeCustom(value)}
            sources={sources}
            onSources={setSources}
            onSourceOptions={setSourceOptions}
          />}
        />
      ) : <MatchupCenter
        row1={shared.rows[0]}
        row2={shared.rows[1]}
        row3={shared.rows[2]}
        row4={shared.rows[3]}
        sourceLabels={sourceLabels}
        matchupMode={shared.mode}
        hideModeSwitch
        hideLaunchButton={workspace && needsPlayers}
        onMatchupModeChange={changeMode}
        onLaunchMatchup={() => void launch()}
        launchDisabled={entries.length < 2}
        launchLoading={loading}
        tutorialStep={tutorial.active && tutorial.stage==='playerPool' ? tutorial.playerPoolStep : null}
        tutorialActive={tutorial.active && tutorial.stage==='playerPool'}
        onTutorialSkipAll={()=>void tutorial.skipTutorial()}
        onRemoveRow1={() => shared.removeAt(0)}
        onRemoveRow2={() => shared.removeAt(1)}
        onRemoveRow3={() => shared.removeAt(2)}
        onRemoveRow4={() => shared.removeAt(3)}
      />}
      {showBanner && <InlineBannerSlot canLoad tr={tr} onClose={() => setBannerPrompt(true)} />}
      <BannerAdFreePrompt visible={showBanner && bannerPrompt} tr={tr} onClose={() => setBannerPrompt(false)} />
      {workspace && <TutorialPageGuide page="matchup" frame={1} onShow={tutorialOnShow} />}
      <ComparisonModal
        workspace={workspace}
        customRadarMode={customEnabled}
        tutorialVisible={playerTutorial && tutorial.playerPoolStep === 'comparison'}
        onTutorialSkipAll={() => void tutorial.skipTutorial()}
        visible={open}
        loading={loading}
        error={error}
        player1={comparisonRow(0)}
        player2={comparisonRow(1)}
        player3={shared.mode >= 3 ? comparisonRow(2) : null}
        player4={shared.mode === 4 ? comparisonRow(3) : null}
        onClose={() => {
          request.current++;
          setOpen(false);
          setLoading(false);
          if (
            tutorial.active &&
            tutorial.stage === "playerPool" &&
            tutorial.playerPoolStep === "comparison"
          ) {
            tutorial.moveToProfile();
            navigation.navigate("Profile", { screen: "MyProfile" });
          }
        }}
      />
      <PlusProUpsellScreen
        visible={adFallback}
        onClose={() => { setAdFallback(false); const resume = fallbackWait.current; fallbackWait.current = null; setTimeout(() => resume?.(navigation.isFocused()), 450); }}
      />
      <Modal
        visible={upgrade !== null}
        transparent
        animationType="fade"
        onRequestClose={closeUpgrade}
      >
        <ReportRewardProvider reward={reward} onOpenPlans={openPlans} onDismissUnavailable={dismissUnavailable}
          unavailableSubtitle={upgrade === 'custom'
            ? (tr ? 'Şu anda reklam yok. Bu sayfayı kapatıp karşılaştırmayı kişiselleştirebilirsin.' : 'No ad is available right now. Close this page to customize the matchup.')
            : (tr ? 'Şu anda reklam yok. Bu sayfayı kapatıp karşılaştırmayı başlatabilirsin.' : 'No ad is available right now. Close this page to start the matchup.')}>
        <View style={styles.backdrop}>
          <View style={styles.prompt}>
            <View style={styles.upgradeHeader}>
              <View style={styles.upgradeIconWrap}>
                <BadgeCheck size={20} color={ACCENT} strokeWidth={2.3} />
              </View>
              <Text style={styles.title}>
                {canWatch
                  ? (upgrade === "custom" ? (tr ? 'Karşılaştırmayı Kişiselleştir' : 'Customize Matchup') : upgrade === "three" ? (tr ? '3’lü Karşılaştırma' : '3-Way Matchup') : (tr ? '4’lü Karşılaştırma' : '4-Way Matchup'))
                  : upgrade === "custom"
                  ? tr
                    ? <><Text style={styles.proHighlight}>PRO</Text> ile karşılaştırmanı kişiselleştir</>
                    : <>Customize with <Text style={styles.proHighlight}>PRO</Text></>
                  : upgrade === "three"
                    ? tr
                      ? <><Text style={styles.plusHighlight}>PLUS</Text> veya <Text style={styles.proHighlight}>PRO</Text> ile 3’lü karşılaştırma</>
                      : <><Text style={styles.plusHighlight}>PLUS</Text> or <Text style={styles.proHighlight}>PRO</Text> for a 3-way matchup</>
                    : tr
                      ? <><Text style={styles.proHighlight}>PRO</Text> ile 4’lü karşılaştırma</>
                      : <><Text style={styles.proHighlight}>PRO</Text> for a 4-way matchup</>}
              </Text>
            </View>
            <Text style={styles.body}>
              {canWatch
                ? (upgrade === 'custom'
                  ? (tr ? <>Karşılaştırmayı kişiselleştirmek için reklam izle veya planını <Text style={styles.proHighlight}>PRO</Text>’ya yükselt.</> : <>Watch an ad or upgrade to <Text style={styles.proHighlight}>PRO</Text> to customize the matchup.</>)
                  : tr
                  ? <>Bu oyuncuları karşılaştırmak için reklam izle veya planını {upgrade === "three" && <><Text style={styles.plusHighlight}>PLUS</Text> veya </>}<Text style={styles.proHighlight}>PRO</Text>’ya yükselt.</>
                  : <>To compare these players, watch an ad or upgrade to {upgrade === "three" && <><Text style={styles.plusHighlight}>PLUS</Text> or </>}<Text style={styles.proHighlight}>PRO</Text>.</>)
                : upgrade === "custom"
                ? tr
                  ? <>Bu özelliğe erişmek için <Text style={styles.proHighlight}>PRO</Text>’ya geç.</>
                  : <>Go <Text style={styles.proHighlight}>PRO</Text> to access this feature.</>
                : upgrade === "three"
                  ? tr
                    ? <>Bu özelliğe erişmek için <Text style={styles.plusHighlight}>PLUS</Text> veya <Text style={styles.proHighlight}>PRO</Text>’ya geç.</>
                    : <>Switch to <Text style={styles.plusHighlight}>PLUS</Text> or <Text style={styles.proHighlight}>PRO</Text> to access this feature.</>
                  : tr
                    ? <>Bu özelliğe erişmek için <Text style={styles.proHighlight}>PRO</Text>’ya geç.</>
                    : <>Switch to <Text style={styles.proHighlight}>PRO</Text> to access this feature.</>}
            </Text>
            {canWatch && <RewardUnlockButton loading={!!reward.busy} disabled={!!reward.busy}
              label={upgrade === 'custom'
                ? (tr ? 'Reklam İzle, Özelleştirmeyi Aç' : 'Watch Ad to Unlock Customization')
                : (tr ? 'Reklam İzle, Karşılaştırmayı Başlat' : 'Watch Ad to Start Matchup')}
              onPress={() => void watchToUnlock()}/>}
            <View style={styles.actions}>
              <Pressable
                style={styles.button}
                onPress={closeUpgrade}
              >
                <Text style={styles.body}>{t("notNow")}</Text>
              </Pressable>
              <PlanManagementButton highlighted={canWatch} onPress={openPlans} />
            </View>
          </View>
        </View>
        </ReportRewardProvider>
      </Modal>
    </>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {JADE: ACCENT, CARD, LINE, MUTED, PANEL, TEXT, themeColor} = colors;

  const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    backgroundColor: themeColor("rgba(0,0,0,0.72)", 'surface'),
  },
  prompt: {
    backgroundColor: PANEL,
    borderWidth: 1,
    borderColor: LINE,
    padding: 22,
    gap: 16,
  },
  upgradeIconWrap: {
    width: 42,
    height: 42,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: CARD,
    alignItems: "center",
    justifyContent: "center",
  },
  upgradeHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { flex: 1, color: TEXT, fontSize: 19, lineHeight: 24, fontWeight: "800" },
  body: { color: MUTED, fontSize: 14, lineHeight: 21 },
  proHighlight: { color: ACCENT, fontWeight: "900" },
  plusHighlight: { color: themeColor("#38BDF8", 'text'), fontWeight: "900" },
  actions: { flexDirection: "row", gap: 10 },
  button: {
    flex: 1,
    minHeight: 44,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: LINE,
    padding: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});
  return {ACCENT, styles};
});
