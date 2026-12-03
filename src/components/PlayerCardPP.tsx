import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { UserRound } from 'lucide-react-native';

import React from 'react';
import { useTranslation } from 'react-i18next';
import {
Alert,
Platform,
Pressable,
StyleSheet,
Text,
useWindowDimensions,
View,
} from 'react-native';

import PlayerCard from '@/components/PlayerCard';
import { TutorialHint,TutorialStrong,type PlayerPoolTutorialStep } from '@/components/Tutorial';

import type { PlayerData } from '@/types';

type PlayerPoolComponentTheme = {
  panel: string;
  card: string;
  line: string;
  accent: string;
  accentSoft: string;
  muted: string;
};

type Props = {
  selectedPlayer: PlayerData | null;
  selectedPlayerForCard: PlayerData | null;
  onMatchup?: () => void;
  matchupDisabled?: boolean;
  onOpenSeasonHistory?: () => void;
  onRevealPotential: () => void;
  onRevealForm: () => void;
  onAddFavoriteSuccess?: () => void;
  onAddFavorite?: (p: PlayerData) => Promise<boolean>;
  onGenerateReport?: (p: PlayerData) => void | Promise<void>;
  reportState?: 'idle' | 'loading' | 'ready';
  reportDisabled?: boolean;
  selectedPlayerId?: string | null;
  revealingPotential: boolean;
  revealingForm: boolean;
  revealedPotentialForCard: boolean;
  revealedFormForCard: boolean;
  tutorialStep?: PlayerPoolTutorialStep | null;
  onTutorialContinue?: () => void;
  onTutorialSkipAll?: () => void;
  theme?: PlayerPoolComponentTheme;
  worldCupMode?: boolean;
  footerContent?: React.ReactNode;
};

export default function PlayerCardPP({
  selectedPlayer,
  selectedPlayerForCard,
  onMatchup,
  matchupDisabled,
  onOpenSeasonHistory,
  onRevealPotential,
  onRevealForm,
  onAddFavoriteSuccess,
  onAddFavorite,
  onGenerateReport,
  reportState = 'idle',
  reportDisabled = false,
  selectedPlayerId = null,
  revealingPotential,
  revealingForm,
  revealedPotentialForCard,
  revealedFormForCard,
  tutorialStep = null,
  onTutorialContinue,
  onTutorialSkipAll,
  theme,
  worldCupMode = false,
  footerContent,
}: Props) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, ACCENT, FRAME_HEADING, themeColor} = themed;

  const { t } = useTranslation();
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const androidCompact = Platform.OS === 'android' && (windowWidth < 390 || fontScale > 1.12);
  const androidTextScale = Platform.OS === 'android' ? 1.15 : undefined;
  const tutorialActive = !!tutorialStep;
  const canPressPotential = !tutorialActive || tutorialStep === 'revealPotential';
  const canPressForm = !tutorialActive || tutorialStep === 'revealForm';
  const canPressMatchup = !tutorialActive || tutorialStep === 'addYamalToMatchup' || tutorialStep === 'addViniciusToMatchup';
  const canPressPortfolio = !tutorialActive || tutorialStep === 'addPortfolio';

  return (
    <View style={[styles.panel, androidCompact && styles.panelCompact, theme && { backgroundColor: theme.panel, borderColor: theme.line }]}>
      {worldCupMode && <View style={[styles.worldCupTopStripe, { backgroundColor: theme?.accent ?? ACCENT }]} />}
      {!selectedPlayer && <View style={[FRAME_HEADING, { marginBottom: 10 }]}>{worldCupMode && <UserRound size={20} color={theme?.accent ?? ACCENT} />}<Text style={styles.sectionTitle}>{t("playerCard", "Player Card")}</Text></View>}
      {selectedPlayer ? (
        <>
          <TutorialHint
            visible={tutorialStep === 'card'}
            title={t('tutorialPlayerCardTitle', 'Player card')}
            body={t(
              'tutorialPlayerCardBody',
              'Review the selected player here. Potential and form can be revealed below.',
            )}
            actionLabel={t('tutorialContinueToPotential', 'Reveal potential next')}
            onAction={onTutorialContinue}
            onSkipAll={onTutorialSkipAll}
            arrow="none"
          />
          <TutorialHint
            visible={tutorialStep === 'addYamalToMatchup' || tutorialStep === 'addViniciusToMatchup'}
            title={t('tutorialAddYamalMatchupTitle', 'Add a player to Matchups')}
            body={t('tutorialCardMatchupBody', 'Tap Matchup on this card to add the player and open Matchups.')}
            targetLabel={t('tutorialPressAddMatchup', 'Press Matchup')}
            onSkipAll={onTutorialSkipAll}
            arrow="down"
          />
          {!worldCupMode && (
            <View style={styles.cardToolbar}>
              <Text style={styles.sectionTitle}>{t('playerCard', 'Player Card')}</Text>
              {onOpenSeasonHistory && !tutorialActive && (
                <Pressable testID="explore-player-season-history" accessibilityRole="button"
                  onPress={onOpenSeasonHistory} style={({ pressed }) => [styles.historyAction, pressed && styles.pressed]}>
                  <Text style={styles.revealScoreButtonText}>{t('careerHistory', 'Career History')}</Text>
                </Pressable>
              )}
            </View>
          )}
          <PlayerCard
            portfolio={!worldCupMode}
            player={selectedPlayerForCard ?? selectedPlayer}
            similarPlayerId={!worldCupMode ? selectedPlayerId ?? undefined : undefined}
            similarDisabled={tutorialActive || revealingPotential || revealingForm}
            matchupDisabled={matchupDisabled}
            onMatchup={canPressMatchup ? onMatchup : undefined}
            heading={worldCupMode ? t("playerCard", "Player Card") : undefined}
            titleAlign="left"
            addFavoriteDisabled={!canPressPortfolio}
            onGenerateReport={onGenerateReport}
            reportState={reportState}
            reportDisabled={reportDisabled || tutorialActive}
            hideNationalityLeague={worldCupMode}
            visualTheme={theme ? {
              cardBackground: themeColor('rgba(167, 132, 244, 0.16)'),
              accent: theme.accent,
            } : undefined}
            onAddFavorite={async (player) => {
              try {
                const ok = onAddFavorite ? await onAddFavorite(player) : false;
                if (ok) {
                  onAddFavoriteSuccess?.();
                }
                return ok;
              } catch (e: any) {
                if (tutorialStep === 'addPortfolio') {
                  onAddFavoriteSuccess?.();
                  return true;
                }
                Alert.alert(t('addFavoriteFailed', 'Add failed'), String(e?.message || e));
                return false;
              }
            }}
          />
          <TutorialHint
            visible={tutorialStep === 'addPortfolio'}
            title={t('tutorialAddPortfolioTitle', 'Add to player portfolio')}
            body={t(
              'tutorialAddPortfolioBody',
              'Tap the plus button inside the player card, on the top right, to save this player to your portfolio.',
            )}
            onSkipAll={onTutorialSkipAll}
            targetContent={
              <View style={styles.plusTargetPill}>
                <Text style={styles.plusTargetText}>＋</Text>
              </View>
            }
            arrow="up"
          />
          <TutorialHint
            visible={!worldCupMode && tutorialStep === 'revealPotential'}
            title={t('tutorialRevealPotentialTitle', 'Reveal potential')}
            body={
              <>
                {t('tutorialRevealPotentialBodyLead', 'Potential projects future performance from the last one year’s match performance data, ')}
                <TutorialStrong>
                  {t('tutorialRelativeTeamLeague', 'relative to the player’s team and league')}
                </TutorialStrong>
                .
              </>
            }
            onSkipAll={onTutorialSkipAll}
            targetLabel={t('tutorialPressRevealPotential', 'Press Reveal Potential')}
            arrow="down"
          />
          <TutorialHint
            visible={tutorialStep === 'revealForm'}
            title={t('tutorialRevealFormTitle', 'Reveal form')}
            body={
              <>
                {t('tutorialRevealFormBodyLead', 'Form is the current performance score from the last one year’s match performance data, ')}
                <TutorialStrong>
                  {t('tutorialRelativeTeamLeague', 'relative to the player’s team and league')}
                </TutorialStrong>
                .
              </>
            }
            onSkipAll={onTutorialSkipAll}
            targetLabel={t('tutorialPressRevealForm', 'Press Reveal Form')}
            arrow="down"
          />
          {footerContent}
          <View style={styles.revealActionsRow}>
            {!worldCupMode ? (
              <Pressable
                testID="player-calculate-potential" accessibilityRole="button" onPress={onRevealPotential}
                disabled={!canPressPotential || revealingPotential || revealedPotentialForCard}
                style={({ pressed }) => [
                  styles.revealScoreButton,
                  theme && { backgroundColor: theme.accentSoft, borderColor: theme.accent },
                  !canPressPotential && styles.revealScoreButtonLocked,
                  revealedPotentialForCard && (theme ? { backgroundColor: theme.card, borderColor: theme.line } : styles.revealScoreButtonMuted),
                  (pressed || revealingPotential) && styles.pressed,
                ]}
              >
                <Text
                  maxFontSizeMultiplier={androidTextScale}
                  style={[
                    styles.revealScoreButtonText,
                    theme && { color: theme.accent },
                    revealedPotentialForCard && styles.revealScoreButtonTextRevealed,
                  ]}
                >
                  {revealingPotential
                    ? t('revealingPotential', 'Revealing potential...')
                    : revealedPotentialForCard
                      ? t('potentialRevealed', 'Potential is Revealed')
                      : t('revealPotential', 'Reveal Potential')}
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              testID="player-calculate-form" accessibilityRole="button" onPress={onRevealForm}
              disabled={!canPressForm || revealingForm || revealedFormForCard}
              style={({ pressed }) => [
                styles.revealScoreButton,
                theme && { backgroundColor: theme.accentSoft, borderColor: theme.accent },
                !canPressForm && styles.revealScoreButtonLocked,
                revealedFormForCard && (theme ? { backgroundColor: theme.card, borderColor: theme.line } : styles.revealScoreButtonMuted),
                (pressed || revealingForm) && styles.pressed,
              ]}
            >
              <Text
                maxFontSizeMultiplier={androidTextScale}
                style={[
                  styles.revealScoreButtonText,
                  theme && { color: theme.accent },
                  revealedFormForCard && (theme ? { color: theme.accent } : styles.revealScoreButtonTextRevealed),
                ]}
              >
                {revealingForm
                  ? t('revealingForm', 'Revealing form...')
                  : revealedFormForCard
                    ? t('formRevealed', 'Form is Revealed')
                    : t('revealForm', 'Reveal Form')}
              </Text>
            </Pressable>
          </View>
        </>
      ) : (
        <View style={[styles.emptyCardState, theme && { backgroundColor: theme.card, borderColor: theme.line }]}>
          <Text maxFontSizeMultiplier={androidTextScale} style={[styles.emptyText, androidCompact && styles.emptyTextCompact, theme && { color: theme.muted }]}>
            {t(
              'playerPoolEmptyTitle',
              'Select a player from the search results to render the card here.',
            )}
          </Text>
        </View>
      )}
    </View>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {FRAME_TITLE, FRAME_STRIPE, FRAME_HEADING, TEXT, MUTED, LINE, ACCENT, CARD, JADE, PANEL, SELECTED, themeColor} = colors;

  const styles = StyleSheet.create({
  panel: {
    borderRadius: 0,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: PANEL,
    padding: 16,
  },
  panelCompact: {
    paddingHorizontal: 12,
  },
  sectionTitle: { ...FRAME_TITLE, color: TEXT, fontWeight: '700', flex: 1, minWidth: 0, marginBottom: 0 },
  sectionTitleCompact: {
    fontSize: 15,
  },
  worldCupTopStripe: { ...FRAME_STRIPE },
  plusTargetPill: {
    borderWidth: 1,
    borderColor: ACCENT,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  plusTargetText: {
    color: ACCENT,
    fontWeight: '800',
    fontSize: 14,
  },
  pressed: {
    opacity: 0.92,
  },
  emptyCardState: {
    borderRadius: 0,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: CARD,
    padding: 18,
    minHeight: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  revealActionsRow: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 10,
  },
  cardToolbar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  historyAction: { minHeight: 44, maxWidth: '55%', justifyContent: 'center', paddingHorizontal: 10, borderWidth: 1, borderColor: LINE, backgroundColor: SELECTED },
  revealScoreButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 0,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: SELECTED,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  revealScoreButtonMuted: {
    borderColor: LINE,
    backgroundColor: CARD,
  },
  revealScoreButtonLocked: {
    opacity: 0.45,
  },
  revealScoreButtonText: {
    color: JADE,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  revealScoreButtonTextRevealed: {
    color: JADE,
  },
  emptyText: {
    color: MUTED,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  emptyTextCompact: {
    fontSize: 13,
    lineHeight: 18,
  },
});
  return {FRAME_TITLE, FRAME_STRIPE, FRAME_HEADING, TEXT, MUTED, LINE, ACCENT, CARD, PANEL, styles, themeColor};
});
