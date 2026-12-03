import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { X } from "lucide-react-native";
import React from "react";
import { useTranslation } from "react-i18next";
import {
ActivityIndicator,
Alert,
Modal,
Pressable,
ScrollView,
StyleSheet,
Text,
TextInput,
View,
} from "react-native";

import DailyScoutPlayerCard from "@/components/DailyScoutPlayerCard";
import {
getDailyScoutChallenge,
setDailyScoutNickname,
skipDailyScoutChallenge,
submitDailyScoutAnswer,
type DailyScoutChallenge,
} from "@/services/api";


type ChallengeModalProps = {
  embedded?: boolean;
  header?: React.ReactNode;
  refreshKey?: number;
  onUpdated?: () => void;
  visible?: boolean;
  autoOpen?: boolean;
  onClose?: () => void;
};

function useLocalizedText() {
  const { i18n } = useTranslation();
  return React.useCallback(
    (value?: { en: string; tr: string } | null) =>
      i18n.language?.startsWith("tr")
        ? value?.tr || value?.en || ""
        : value?.en || value?.tr || "",
    [i18n.language],
  );
}

function isNicknameTakenError(message: string) {
  return message.toLowerCase().includes("nickname is already taken");
}

export function DailyScoutChallengeModal({
  visible,
  embedded = false,
  header, refreshKey, onUpdated,
  autoOpen = false,
  onClose,
}: ChallengeModalProps) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, ACCENT, MUTED, TEXT} = themed;

  const { t } = useTranslation();
  const localized = useLocalizedText();
  const [internalOpen, setInternalOpen] = React.useState(false);
  const [challenge, setChallenge] = React.useState<DailyScoutChallenge | null>(
    null,
  );
  const [loading, setLoading] = React.useState(false);
  const [loadError, setLoadError] = React.useState(false);
  const [submittingId, setSubmittingId] = React.useState<string | null>(null);
  const [savingNickname, setSavingNickname] = React.useState(false);
  const [nickname, setNickname] = React.useState("");
  const controlled = typeof visible === "boolean";
  const open = controlled ? !!visible : internalOpen;

  const close = React.useCallback(() => {
    if (!controlled) setInternalOpen(false);
    onClose?.();
  }, [controlled, onClose]);

  const loadChallenge = React.useCallback(async (shouldAutoOpen: boolean) => {
    try {
      setLoading(true);
      setLoadError(false);
      const next = await getDailyScoutChallenge();
      setChallenge(next);
      if (shouldAutoOpen && next.attempt.status === "available") {
        setInternalOpen(true);
      }
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (autoOpen) loadChallenge(true);
  }, [autoOpen, loadChallenge]);

  React.useEffect(() => {
    if (visible) loadChallenge(false);
  }, [loadChallenge, visible, refreshKey]);

  const completed = challenge?.attempt.status === "completed";
  const skipped = challenge?.attempt.status === "skipped";
  const needsNickname = !!challenge?.attempt.needsNickname;

  const handleSkip = async () => {
    try {
      setLoading(true);
      const next = await skipDailyScoutChallenge();
      setChallenge(next);
      close();
    } catch (err: any) {
      Alert.alert(
        t("dailyScoutErrorTitle", "Challenge failed"),
        String(err?.message || err),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDismiss = async () => {
    if (loading || submittingId || savingNickname) return;
    if (challenge?.attempt.status === "available") {
      await handleSkip();
      return;
    }
    close();
  };

  const handleAnswer = async (choiceId: string) => {
    if (!challenge || completed || submittingId || loading || savingNickname || needsNickname) return;

    try {
      setSubmittingId(choiceId);
      const next = await submitDailyScoutAnswer(
        challenge.challengeId,
        choiceId,
      );
      setChallenge(next);
      onUpdated?.();
    } catch (err: any) {
      if (String(err?.message || err).includes('NICKNAME_REQUIRED')) {
        setChallenge(current => current ? {...current, attempt: {...current.attempt, needsNickname: true}} : current);
        return;
      }
      Alert.alert(
        t("dailyScoutErrorTitle", "Challenge failed"),
        String(err?.message || err).includes('DAILY_CHALLENGE_EXPIRED')
          ? t('dailyScoutExpired', 'Today’s question has changed. Loading the new question…')
          : String(err?.message || err),
      );
      if (String(err?.message || err).includes('DAILY_CHALLENGE_EXPIRED')) { void loadChallenge(false); onUpdated?.(); }
    } finally {
      setSubmittingId(null);
    }
  };

  const handleNickname = async () => {
    const trimmed = nickname.trim();
    if (savingNickname || trimmed.length < 2) return;

    try {
      setSavingNickname(true);
      await setDailyScoutNickname(trimmed);
      setChallenge((current) =>
        current
          ? {
              ...current,
              attempt: { ...current.attempt, needsNickname: false },
            }
          : current,
      );
      setNickname("");
      onUpdated?.();
    } catch (err: any) {
      const message = String(err?.message || err);
      Alert.alert(
        t("dailyScoutNicknameFailed", "Nickname failed"),
        isNicknameTakenError(message)
          ? t(
              "dailyScoutNicknameTaken",
              "This nickname is already taken for this week.",
            )
          : message,
      );
    } finally {
      setSavingNickname(false);
    }
  };

  const challengeHeader = (
    <View style={styles.header}>
      <Text accessibilityRole="header" style={styles.title}>
        {embedded ? t("dailyScoutTodayQuestion", "Today’s Question") : t("dailyScoutChallengeTitle", "Player Discovery League")}
      </Text>
      {!embedded && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("close", "Close")}
          onPress={handleDismiss}
          style={styles.closeButton}
        >
          <X size={18} color={MUTED} />
        </Pressable>
      )}
    </View>
  );
  const content = (
    <View style={embedded ? { flex: 1 } : styles.backdrop}>
      <View style={embedded ? { flex: 1 } : styles.modal}>
        {!embedded && challengeHeader}
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          contentContainerStyle={
            embedded ? styles.embeddedScrollContent : styles.scrollContent
          }
        >
          {header}
          {needsNickname && (
            <View style={styles.nicknameBoxInline}>
              <Text accessibilityRole="header" style={styles.nicknameTitle}>
                {t(
                  "dailyScoutNicknameTitle",
                  "Choose Your Nickname",
                )}
                  </Text>
                  <Text style={styles.nicknameText}>
                    {t(
                      "dailyScoutNicknameBody",
                      "Use the same nickname in both leagues.",
                    )}
                  </Text>
                  <Text style={styles.nicknameText}>{t("dailyScoutNicknameRequired", "Choose your nickname before submitting a prediction.")}</Text>
                  <TextInput
                    accessibilityLabel={t("dailyScoutNicknamePlaceholder", "Nickname")}
                    autoCapitalize="none"
                    value={nickname}
                    onChangeText={setNickname}
                    maxLength={24}
                    placeholder={t(
                      "dailyScoutNicknamePlaceholder",
                      "Nickname",
                    )}
                    placeholderTextColor={MUTED}
                    style={styles.nicknameInput}
                  />
                  <Pressable
                    accessibilityRole="button"
                    disabled={savingNickname || nickname.trim().length < 2}
                    onPress={handleNickname}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      (savingNickname || nickname.trim().length < 2) &&
                        styles.disabledButton,
                      pressed && styles.pressed,
                    ]}
                  >
                    {savingNickname ? (
                      <ActivityIndicator size="small" color={TEXT} />
                    ) : (
                      <Text style={styles.primaryButtonText}>
                        {t("dailyScoutSaveNickname", "Save nickname")}
                      </Text>
                    )}
                  </Pressable>
                </View>
              )}
          <View
            testID="daily-scout-question-frame"
            style={embedded ? styles.questionFrame : undefined}
          >
            {embedded && challengeHeader}
            <View style={embedded ? styles.questionBody : { gap: 12 }}>
              <Text style={styles.question}>
                {t(
                  "dailyScoutFixedQuestion",
                  "Which player best fits today's scouting strategy?",
                )}
              </Text>

              {!!localized(challenge?.strategy) && (
                <View style={styles.strategyBox}>
                  <Text style={styles.strategyLabel}>
                    {t("dailyScoutStrategyLabel", "Today's strategy")}
                  </Text>
                  <Text style={styles.strategyText}>
                    {localized(challenge?.strategy)}
                  </Text>
                </View>
              )}
            </View>
          </View>
          {loadError ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => loadChallenge(false)}
              style={styles.skipButton}
            >
              <Text style={styles.skipButtonText}>
                {t("portfolioRetry", "Try again")}
              </Text>
            </Pressable>
          ) : loading && !challenge ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator color={ACCENT} />
            </View>
          ) : (
            <>
              {completed && (
                <View
                  style={[
                    styles.resultBox,
                    challenge.attempt.isCorrect
                      ? styles.resultGood
                      : styles.resultBad,
                  ]}
                >
                  <Text style={styles.resultTitle}>
                    {challenge.attempt.isCorrect
                      ? t("dailyScoutCorrect", "Correct pick")
                      : t("dailyScoutWrong", "Wrong pick")}
                  </Text>
                  <Text style={styles.resultText}>
                    {localized(challenge.explanation)}
                  </Text>
                  <Text style={styles.scoreText}>
                    {t("dailyScoutScoreEarned", "{{score}} pts earned", {
                      score: challenge.attempt.score ?? 0,
                    })}
                  </Text>
                </View>
              )}

              {challenge?.choices.map((choice, index) => {
                const isWinner =
                  completed &&
                  String(choice.id) === String(challenge.winnerPlayerId);
                const isChosen =
                  completed &&
                  String(choice.id) ===
                    String(challenge.attempt.chosenPlayerId);
                const wrongChosen = isChosen && !isWinner;
                const optionLetter =
                  ["A", "B", "C"][index] ?? String(index + 1);

                return (
                  <View
                    key={choice.id}
                    testID={`daily-scout-option-${index + 1}`}
                    style={[
                      styles.choice,
                      isWinner && styles.choiceCorrect,
                      wrongChosen && styles.choiceWrong,
                    ]}
                  >
                    <Pressable
                      testID={`daily-scout-choose-${index + 1}`}
                      accessibilityRole="button"
                      disabled={completed || !!submittingId || loading || savingNickname || needsNickname}
                      accessibilityState={{disabled: completed || !!submittingId || loading || savingNickname || needsNickname}}
                      onPress={() => handleAnswer(choice.id)}
                      style={[
                        styles.optionHeader,
                        !completed && !submittingId && !loading && !savingNickname && !needsNickname && styles.optionHeaderAvailable,
                        isWinner && styles.optionHeaderCorrect,
                        wrongChosen && styles.optionHeaderWrong,
                      ]}
                    >
                      <View style={styles.optionBadge}>
                        <Text style={styles.optionBadgeText}>
                          {optionLetter}
                        </Text>
                      </View>
                      <Text style={styles.optionHeaderText}>
                        {completed
                          ? isWinner
                            ? t("dailyScoutCorrectOption", "Correct option")
                            : isChosen
                              ? t("dailyScoutYourPick", "Your pick")
                              : t("dailyScoutOption", "Option {{letter}}", { letter: optionLetter })
                          : t("dailyScoutChooseOption", "Choose player")}
                      </Text>
                    </Pressable>
                    <DailyScoutPlayerCard
                      id={choice.id}
                      player={choice.player}
                      onNavigate={close}
                    />
                    {submittingId === choice.id && (
                      <View style={styles.choiceLoader}>
                        <ActivityIndicator color={ACCENT} />
                      </View>
                    )}
                  </View>
                );
              })}

              {!completed && !skipped && (
                <Pressable accessibilityRole="button"
                  disabled={loading}
                  onPress={handleSkip}
                  style={styles.skipButton}
                >
                  <Text style={styles.skipButtonText}>
                    {t("dailyScoutSkipToday", "Skip today")}
                  </Text>
                </Pressable>
              )}
            </>
          )}
        </ScrollView>
      </View>
    </View>
  );
  return embedded ? (
    content
  ) : (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={handleDismiss}
    >
      {content}
    </Modal>
  );
}

const getModuleTheme = createThemedStyles(({ BG, CARD, CONTROL_LINE, DANGER, JADE: ACCENT, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT, themeColor }: ThemeColors) => ({
  ACCENT, MUTED, TEXT,
  styles: StyleSheet.create({
    embeddedScrollContent: { gap: 12, paddingBottom: 32, width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 14, paddingTop: 14 },
    questionFrame: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    questionBody: { padding: 12, gap: 10 },
    backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,.64)", justifyContent: "center", padding: 14 },
    modal: { width: '100%', maxWidth: 560, maxHeight: "88%", alignSelf: 'center', borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    header: { minHeight: 44, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, gap: 8, borderBottomWidth: 1, borderBottomColor: LINE, backgroundColor: RAIL },
    title: { flex: 1, color: TEXT, fontSize: 16, fontWeight: "600" },
    closeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    loadingWrap: { minHeight: 88, alignItems: "center", justifyContent: "center" },
    scrollContent: { padding: 12, gap: 12 },
    question: { color: TEXT, fontSize: 15, fontWeight: "600", lineHeight: 22 },
    strategyBox: { borderLeftWidth: 2, borderColor: ACCENT, backgroundColor: CARD, padding: 10, gap: 4 },
    strategyLabel: { color: ACCENT, fontWeight: "600", fontSize: 12 },
    strategyText: { color: TEXT, fontSize: 13, lineHeight: 20 },
    choice: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    choiceCorrect: { borderColor: ACCENT },
    choiceWrong: { borderColor: DANGER },
    choiceLoader: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,.28)" },
    optionHeader: { minHeight: 44, paddingHorizontal: 10, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: LINE, backgroundColor: RAIL, flexDirection: "row", alignItems: "center", gap: 8 },
    optionHeaderAvailable: { backgroundColor: SELECTED },
    optionHeaderCorrect: { borderBottomColor: ACCENT, backgroundColor: SELECTED },
    optionHeaderWrong: { borderBottomColor: DANGER, backgroundColor: themeColor("rgba(229,72,77,.11)", 'surface') },
    optionBadge: { width: 26, height: 26, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: LINE, backgroundColor: CARD },
    optionBadgeText: { color: ACCENT, fontWeight: "600", fontSize: 13 },
    optionHeaderText: { flexShrink: 1, color: TEXT, fontWeight: "600", fontSize: 13 },
    resultBox: { borderWidth: 1, padding: 12, gap: 6 },
    resultGood: { borderColor: ACCENT, backgroundColor: SELECTED },
    resultBad: { borderColor: DANGER, backgroundColor: themeColor("rgba(229,72,77,.10)", 'surface') },
    resultTitle: { color: TEXT, fontWeight: "600", fontSize: 15 },
    resultText: { color: MUTED, lineHeight: 20, fontSize: 13 },
    scoreText: { color: ACCENT, fontWeight: "700" },
    nicknameBoxInline: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL, padding: 12, gap: 8 },
    nicknameTitle: { color: TEXT, fontWeight: "600", fontSize: 15 },
    nicknameText: { color: MUTED, fontSize: 13, lineHeight: 19 },
    nicknameInput: { minHeight: 44, borderWidth: 1, borderColor: CONTROL_LINE, borderRadius: 4, paddingHorizontal: 10, color: TEXT, backgroundColor: BG },
    primaryButton: { minHeight: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: LINE, backgroundColor: SELECTED },
    primaryButtonText: { color: ACCENT, fontWeight: "600" },
    disabledButton: { opacity: 0.48 },
    skipButton: { minHeight: 44, alignSelf: "center", justifyContent: 'center', paddingHorizontal: 12 },
    skipButtonText: { color: MUTED, fontWeight: "600" },
    pressed: { opacity: 0.86 },
  }),
}));
