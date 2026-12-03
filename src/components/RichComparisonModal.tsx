import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { GitCompareArrows,Trophy,X } from "lucide-react-native";
import React from "react";
import { useTranslation } from "react-i18next";
import {
ActivityIndicator,
Modal,
Pressable,
ScrollView,
Text,
View,
type LayoutChangeEvent,
type NativeScrollEvent,
type NativeSyntheticEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { PlayerData } from "@/types";
import {
CATEGORIES,
comparisonScoreVisibility,
leaderSummaries,
metricGroup,
scoreGroup,
type MetricUnit,
} from "@/utils/comparisonGroups";
import ComparisonIdentityCard from "./ComparisonIdentityCard";
import MetricSection from "./ComparisonMetricSection";
import UnitSwitch from "./ComparisonUnitSwitch";
import CustomMatchupComparison from "./CustomMatchupComparison";
import { TutorialHint } from "./Tutorial";
import { careerMetricTitle } from "@/utils/seasonData";
import { getThemed_workspaceComparisonStyles, getThemed_workspaceComparisonColors, getThemed_COMPARISON_COLORS as __getThemed_COMPARISON_COLORS,getThemed_comparisonStyles as __getThemed_styles,comparisonParticipantLabels } from "./comparisonAppearance";
type ComparisonPlayer = {
  id: string;
  player: PlayerData;
};

type Props = {
  workspace?: boolean;
  customRadarMode?: boolean;
  visible: boolean;
  loading: boolean;
  error: string | null;
  player1: ComparisonPlayer | null;
  player2: ComparisonPlayer | null;
  player3?: ComparisonPlayer | null;
  player4?: ComparisonPlayer | null;
  onClose: () => void;
  tutorialVisible?: boolean;
  onTutorialSkipAll?: () => void;
  worldCupMode?: boolean;
  theme?: {
    panel: string;
    card: string;
    line: string;
    accent: string;
    accentSoft: string;
    winnerAccent?: string;
    winnerSoft?: string;
    muted: string;
  };
};

export default function RichComparisonModal(props: Props) {
  const themed = useThemedStyles(getModuleTheme);
  const { workspace = false } = props;
  const styles = workspace ? themed.workspaceStyles : themed.styles;
  const COMPARISON_COLORS = workspace ? themed.workspaceColors : themed.COMPARISON_COLORS;
  const { MUTED, DANGER, themeColor } = themed;
  const ACCENT = workspace ? themed.JADE : themed.ACCENT;

  const { t, i18n } = useTranslation();
  const tr = i18n.language.startsWith("tr");
  const insets = useSafeAreaInsets();
  const entries = [
    props.player1,
    props.player2,
    props.player3,
    props.player4,
  ].filter((p): p is ComparisonPlayer => !!p);
  const players = entries.map((e) => e.player);
  const participants = comparisonParticipantLabels(players, tr);
  const scoreVisibility = comparisonScoreVisibility(
    players.filter((player) => player.entityType !== "league"),
  );
  const allowTotal = !players.some((p) => p.entityType === "league");
  const [units, setUnits] = React.useState<Record<string, MetricUnit>>({});
  const [activeGroup, setActiveGroup] = React.useState('leaders');
  const [showParticipants, setShowParticipants] = React.useState(false);
  const resultScroll = React.useRef<ScrollView>(null);
  const sectionOffsets = React.useRef<Record<string, number>>({});
  const trackingManualScroll = React.useRef(false);
  const key = entries.map((e) => e.id).join("|");
  React.useEffect(() => {
    setUnits({});
    setActiveGroup('leaders');
    setShowParticipants(false);
    trackingManualScroll.current = false;
  }, [props.visible, key]);
  const unit = (key: string): MetricUnit =>
    !allowTotal && units[key] === "total" ? "per90" : units[key] || "per90";
  const setUnit = (key: string) => (value: MetricUnit) =>
    setUnits((previous) => ({ ...previous, [key]: value }));
  const summaries = leaderSummaries(
    players,
    unit("leaders"),
    props.worldCupMode,
  );
  const overall = Array(players.length).fill(0) as number[];
  summaries.forEach((summary) =>
    summary.winners.forEach((index) => overall[index]++),
  );
  const maximum = Math.max(0, ...overall);
  const winners = overall.flatMap((value, index) =>
    value > 0 && value === maximum ? [index] : [],
  );
  const names = (indexes: number[]) =>
    indexes.length ? (
      indexes.map((i, position) => (
        <React.Fragment key={i}>
          {position > 0 && "\n"}
          <Text style={{ color: workspace ? ACCENT : COMPARISON_COLORS[i] }}>
            {participants[i].name}
          </Text>
        </React.Fragment>
      ))
    ) : (
      <Text style={{ color: MUTED }}>{tr ? "Berabere" : "Tie"}</Text>
    );
  const label = (metric: string) =>
    metric === "Potential"
      ? tr
        ? "Potansiyel"
        : "Potential"
      : metric === "Form"
        ? tr
          ? "Form"
          : "Form"
        : metric === "Rating"
          ? tr
            ? "Puan"
            : "Rating"
          : String(t(`metric.${metric}`, metric));
  const groups = [
    scoreGroup(players),
    ...CATEGORIES.map((category) => {
      const group = metricGroup(players, category, unit(category.key), props.worldCupMode);
      return workspace ? { ...group, tr: careerMetricTitle(category.key, true), en: careerMetricTitle(category.key, false) } : group;
    }).filter((group) => group.rows.length),
  ].filter(group => !workspace || group.rows.length > 0);
  const leadersTitle = tr ? 'Kategori Liderleri' : 'Category Leaders';
  const resultTabs = [
    { key: 'leaders', title: leadersTitle },
    ...groups.map(group => ({
      key: group.key,
      title: group.key === 'scoutwise_scores' ? (tr ? 'Skorlar' : 'Scores') : tr ? group.tr : group.en,
    })),
  ];
  const recordSection = (section: string) => (event: LayoutChangeEvent) => {
    sectionOffsets.current[section] = event.nativeEvent.layout.y;
  };
  const scrollToSection = (section: string) => {
    const y = sectionOffsets.current[section];
    if (y == null) return;
    trackingManualScroll.current = false;
    setActiveGroup(section);
    resultScroll.current?.scrollTo({ y, animated: true });
  };
  const updateVisibleSection = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!trackingManualScroll.current) return;
    const offset = nativeEvent.contentOffset.y + 20;
    const current = [...resultTabs].reverse().find(tab => (sectionOffsets.current[tab.key] ?? Infinity) <= offset);
    setActiveGroup(current?.key ?? 'leaders');
  };
  const toggleParticipants = () => {
    trackingManualScroll.current = false;
    setShowParticipants(previous => !previous);
    setActiveGroup('leaders');
    resultScroll.current?.scrollTo({ y: 0, animated: true });
  };

  return (
    <>
      <Modal
        transparent
        visible={props.visible}
        animationType="fade"
        onRequestClose={props.onClose}
      >
        <View
          style={[
            styles.backdrop,
            {
              paddingTop: Math.max(14, insets.top),
              paddingBottom: Math.max(14, insets.bottom),
            },
          ]}
        >
          <View
            style={[
              styles.modalCard,
              { width: "100%", maxWidth: 620, alignSelf: "center" },
              props.theme && {
                backgroundColor: props.theme.panel,
                borderColor: props.theme.line,
              },
            ]}
            testID="comparison-result-modal"
            accessibilityViewIsModal={workspace}
          >
            <View style={styles.modalHeader}>
              <View style={styles.titleRow}>
                {!workspace && <GitCompareArrows size={18} color={props.theme?.accent ?? ACCENT} />}
                <Text
                  style={[
                    styles.modalTitle,
                    props.theme && { color: props.theme.accent },
                  ]}
                >
                  {players.some((player) => player.entityType === "league")
                    ? tr
                      ? "Eşleşme Karşılaştırması"
                      : "Matchup Comparison"
                    : t("matchupComparisonTitle", "Matchup Comparison")}
                </Text>
              </View>
              <Pressable
                testID="comparison-close"
                accessibilityLabel={tr ? "Kapat" : "Close"}
                accessibilityRole="button"
                hitSlop={workspace ? undefined : 10}
                style={workspace ? themed.workspaceStyles.resultClose : undefined}
                onPress={props.onClose}
              >
                <X size={20} color={workspace ? MUTED : DANGER} />
              </Pressable>
            </View>
            {props.loading ? (
              <View style={[styles.loadingState, workspace && themed.workspaceStyles.resultStatus]}>
                <ActivityIndicator color={ACCENT} />
                <Text style={styles.loadingText}>
                  {tr ? "Karşılaştırma hazırlanıyor…" : "Loading comparison…"}
                </Text>
              </View>
            ) : props.error ? (
              <View style={[styles.emptyState, workspace && themed.workspaceStyles.resultStatus]}>
                <Text style={styles.errorText}>{props.error}</Text>
              </View>
            ) : players.length < 2 ? (
              <View style={[styles.emptyState, workspace && themed.workspaceStyles.resultStatus]}>
                <Text style={styles.emptyText}>
                  {tr
                    ? "En az iki katılımcı seç."
                    : "Select at least two participants."}
                </Text>
              </View>
            ) : (
              <>
                {workspace && (
                  <View style={themed.workspaceStyles.resultNavigation}>
                    <Pressable testID="comparison-show-participants" accessibilityRole="button"
                      accessibilityState={{ expanded: showParticipants }}
                      onPress={toggleParticipants} style={themed.workspaceStyles.participantsToggle}>
                      <Text style={themed.workspaceStyles.participantsNames}>{players.map(player => player.name).join(' · ')}</Text>
                      <Text style={themed.workspaceStyles.participantsAction}>{showParticipants ? (tr ? 'Gizle' : 'Hide') : (tr ? 'Detaylar' : 'Details')}</Text>
                    </Pressable>
                    {!props.customRadarMode && (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        accessibilityRole="tablist"
                        contentContainerStyle={themed.workspaceStyles.resultTabs}
                      >
                        {resultTabs.map(tab => {
                          const selected = tab.key === activeGroup;
                          return (
                            <Pressable key={tab.key} testID={`comparison-tab-${tab.key}`} accessibilityRole="tab"
                              accessibilityState={{ selected }} onPress={() => scrollToSection(tab.key)}
                              style={[themed.workspaceStyles.resultTab, selected && themed.workspaceStyles.resultTabActive]}>
                              <Text style={[themed.workspaceStyles.resultTabLabel, selected && themed.workspaceStyles.resultTabLabelActive]}>{tab.title}</Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    )}
                  </View>
                )}
                <ScrollView
                  ref={resultScroll}
                  testID="comparison-result-scroll"
                  onScrollBeginDrag={workspace && !props.customRadarMode ? () => { trackingManualScroll.current = true; } : undefined}
                  onScroll={workspace && !props.customRadarMode ? updateVisibleSection : undefined}
                  scrollEventThrottle={32}
                  style={workspace ? themed.workspaceStyles.resultScroll : undefined}
                  showsVerticalScrollIndicator={workspace}
                  contentContainerStyle={workspace ? themed.workspaceStyles.resultBody : undefined}
                >
                  <TutorialHint
                    visible={!!props.tutorialVisible}
                    title={String(
                      t("tutorialComparisonTitle", "Matchup comparison"),
                    )}
                    body={String(
                      t(
                        "tutorialComparisonBody",
                        "Compare the shared metrics. Close this modal when you are done.",
                      ),
                    )}
                    onSkipAll={props.onTutorialSkipAll}
                    arrow="none"
                  />
                  {(!workspace || showParticipants) && <View style={styles.playersStack}>
                    {players.map((player, i) => (
                      <ComparisonIdentityCard
                        key={entries[i].id}
                        testID={`comparison-card-${i + 1}`}
                        player={player}
                        scoreVisibility={scoreVisibility}
                        label={participants[i].slot}
                        slotColor={COMPARISON_COLORS[i]}
                        theme={props.theme}
                        worldCupMode={props.worldCupMode}
                        workspace={workspace}
                      />
                    ))}
                  </View>}
                  {!props.customRadarMode && (
                    <View
                      onLayout={workspace ? recordSection('leaders') : undefined}
                      style={[
                        styles.summaryBlock,
                        props.theme && { backgroundColor: props.theme.card },
                        !workspace && { borderColor: props.theme?.accent ?? ACCENT, borderWidth: 1.5 },
                      ]}
                    >
                      <View style={styles.summaryHeader}>
                        {!workspace && <Trophy size={16} color={props.theme?.accent ?? ACCENT} />}
                        <Text style={styles.summaryTitle}>
                          {leadersTitle}
                        </Text>
                      </View>
                      <UnitSwitch
                        workspace={workspace}
                        value={unit("leaders")}
                        onChange={setUnit("leaders")}
                        allowTotal={allowTotal}
                        tr={tr}
                      />
                      <View
                        testID="comparison-overall-leader"
                        style={[
                          styles.summaryRow,
                          workspace ? themed.workspaceStyles.summaryOverall : {
                            borderWidth: 1,
                            borderColor: ACCENT,
                            borderRadius: 12,
                            backgroundColor: themeColor("rgba(22,163,74,.12)", 'surface'),
                            padding: 12,
                            marginVertical: 12,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.summaryCategory,
                            { color: ACCENT, fontWeight: "900" },
                          ]}
                        >
                          {tr ? "Genel Lider" : "Overall Leader"}
                        </Text>
                        <Text style={[styles.summaryWinner, { color: ACCENT }]}>
                          {names(
                            players.length === 2 && winners.length === 2
                              ? []
                              : winners,
                          )}
                        </Text>
                        <Text style={styles.summaryScore}>
                          {overall.join("-")}
                        </Text>
                      </View>
                      <View style={styles.summaryGrid}>
                        {summaries.map((summary) => (
                          <View key={summary.key} style={styles.summaryRow}>
                            <Text style={styles.summaryCategory}>
                              {tr ? summary.tr : summary.en}
                            </Text>
                            <Text
                              style={[
                                styles.summaryWinner,
                                {
                                  color: summary.winners.length
                                    ? (props.theme?.winnerAccent ?? ACCENT)
                                    : MUTED,
                                },
                              ]}
                            >
                              {names(summary.winners)}
                            </Text>
                            <Text style={styles.summaryScore}>
                              {summary.wins.join("-")}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}
                  {!props.customRadarMode && groups.map(group => (
                    <MetricSection
                      key={group.key}
                      group={group}
                      unit={unit(group.key)}
                      onUnit={setUnit(group.key)}
                      allowTotal={allowTotal}
                      players={players}
                      tr={tr}
                      language={i18n.language}
                      label={label}
                      theme={props.theme}
                      workspace={workspace}
                      onLayout={workspace ? recordSection(group.key) : undefined}
                    />
                  ))}
                  {props.customRadarMode && (
                    <CustomMatchupComparison
                      key={`${key}:${props.visible}`}
                      entries={entries}
                      workspace={workspace}
                      worldCupMode={props.worldCupMode}
                    />
                  )}
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {ACCENT, JADE, DANGER, MUTED, themeColor} = colors;
  const styles = __getThemed_styles(colors);
  const COMPARISON_COLORS = __getThemed_COMPARISON_COLORS(colors);

  return {ACCENT, JADE, DANGER, MUTED, styles, COMPARISON_COLORS, themeColor,
    workspaceStyles: getThemed_workspaceComparisonStyles(colors), workspaceColors: getThemed_workspaceComparisonColors(colors)};
});
