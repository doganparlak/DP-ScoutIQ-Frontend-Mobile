import { tableCellValue } from '@/utils/tableCellValue';
import type { SeasonPlayerCandidate } from '@/services/seasonData';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';

import { Check,ChevronDown,Shirt,X } from 'lucide-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import {
ActivityIndicator,
Modal,
Platform,
Pressable,
ScrollView,
StyleSheet,
Text,
useWindowDimensions,
View,
} from 'react-native';

import { TutorialHint } from '@/components/Tutorial';
import { rolePickerCode } from '@/services/api';

import type { PlayerData } from '@/types';

type PlayerPoolComponentTheme = {
  panel: string;
  card: string;
  line: string;
  accent: string;
  accentSoft: string;
  activeRow: string;
  muted: string;
};

export const ROW_HEIGHT = 48;
export const CANDIDATE_TABLE_VISIBLE_ROWS = 5;

const COL = {
  name: 1.5,
  team: 1.35,
  age: 0.65,
  roles: 1.25,
} as const;

export type SearchResultRow = {
  id: string;
  player: PlayerData;
};

export type CandidateSortKey = 'name' | 'nationality' | 'team' | 'age' | 'role';

function hasAbbreviation(token: string) {
  return /[.]/.test(token);
}

function compactDisplayName(name: string) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return name;
  return parts.filter((part) => !hasAbbreviation(part)).at(-1) || parts.at(-1) || parts[0];
}

function normalizeRoleLabel(value?: string) {
  return rolePickerCode(value);
}

function roleLabels(player: PlayerData) {
  const fromSeen = player.meta?.positionNamesSeen ?? [];
  const fromRoles = player.meta?.roles ?? [];
  const labels = (fromSeen.length ? fromSeen : fromRoles)
    .map(normalizeRoleLabel)
    .filter(Boolean);
  return Array.from(new Set(labels));
}

function rolePreviewLabels(player: PlayerData) {
  return roleLabels(player).slice(0, 2);
}

type Props = {
  results: SearchResultRow[];
  seasonCandidates?: SeasonPlayerCandidate[];
  seasonSearching?: boolean;
  onSelectSeason?: (candidate: SeasonPlayerCandidate) => void;
  sortedResults: SearchResultRow[];
  selectedPlayerId: string | null;
  searching: boolean;
  error: string | null;
  candidateTableHeight: number;
  sortLabel: string;
  sortOpen: boolean;
  setSortOpen: (value: boolean) => void;
  sortKey: CandidateSortKey;
  cycleSort: (key: CandidateSortKey) => void;
  onSelectRow: (row: SearchResultRow) => void;
  tutorialStep?: 'candidates' | 'viniciusReady' | null;
  onTutorialContinue?: () => void;
  onTutorialSkipAll?: () => void;
  rowsLocked?: boolean;
  scrollLocked?: boolean;
  theme?: PlayerPoolComponentTheme;
  worldCupMode?: boolean;
};

export default function CandidatePlayers({
  results,
  sortedResults,
  seasonCandidates = [],
  seasonSearching = false,
  onSelectSeason,
  selectedPlayerId,
  searching,
  error,
  candidateTableHeight,
  sortLabel,
  sortOpen,
  setSortOpen,
  sortKey,
  cycleSort,
  onSelectRow,
  tutorialStep = null,
  onTutorialContinue,
  onTutorialSkipAll,
  rowsLocked = false,
  scrollLocked = false,
  theme,
  worldCupMode = false,
}: Props) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, ACCENT, FRAME_HEADING, MUTED, themeColor} = themed;

  const { t } = useTranslation();
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const androidCompact = Platform.OS === 'android' && (windowWidth < 390 || fontScale > 1.12);
  const androidTextScale = Platform.OS === 'android' ? 1.15 : undefined;
  const renderRows = React.useCallback((
    rows: SearchResultRow[],
    onPress?: (row: SearchResultRow) => void,
    activeId?: string | null,
    emptyMessage?: string,
    rowTheme?: PlayerPoolComponentTheme,
    nameFormatter?: (name: string) => string,
    clickableCards = false,
  ) => {
    const activeTheme = rowTheme ?? theme;
    const verticalSeparatorStyle = [styles.vsep, activeTheme && { backgroundColor: activeTheme.line }];
    const displayEmptyMessage =
      emptyMessage ?? t('playerPoolEmptyBody', 'Run a search to see matching players from your database.');

    if (rows.length === 0) {
      return (
        <View style={styles.emptyRow}>
          <Text maxFontSizeMultiplier={androidTextScale} style={[styles.emptyText, activeTheme && { color: activeTheme.muted }]}>
            {displayEmptyMessage}
          </Text>
        </View>
      );
    }

    return rows.map(row => {
      const roles = rolePreviewLabels(row.player);
      const isActive = activeId === row.id;
      const activeAccent = activeTheme?.accent ?? ACCENT;
      const rowContent = (
        <>
          <Text maxFontSizeMultiplier={androidTextScale} numberOfLines={2}
            style={[styles.td, styles.cell, styles.nameCell, { flex: COL.name }]}>
            {worldCupMode ? nameFormatter?.(row.player.name) ?? compactDisplayName(row.player.name) : row.player.name}
          </Text>
          <View style={verticalSeparatorStyle} />
          <View style={[styles.cell, styles.detailCell, { flex: COL.team }]}>
            <Text numberOfLines={1} style={styles.clubName}>{tableCellValue(row.player.meta?.team)}</Text>
            {!worldCupMode && !!row.player.meta?.league && <Text numberOfLines={1} style={styles.resultMeta}>{row.player.meta.league}</Text>}
          </View>
          <View style={verticalSeparatorStyle} />
          <Text maxFontSizeMultiplier={androidTextScale} style={[styles.td, styles.cell, isActive && styles.activeCellText, androidCompact && styles.tdCompact, { flex: COL.age, textAlign: 'center' }]}>
            {tableCellValue(row.player.meta?.age)}
          </Text>
          <View style={verticalSeparatorStyle} />
          <View style={[styles.cell, styles.rolePillGroup, { flex: COL.roles }]}>
            {roles.length ? roles.map((role) => (
              <View
                key={role}
                style={[
                  styles.rolePill,
                  worldCupMode && styles.rolePillWorldCup,
                  activeTheme && { backgroundColor: activeTheme.accentSoft, borderColor: activeTheme.line },
                  isActive && { backgroundColor: themeColor('rgba(36, 245, 166, 0.20)', 'surface'), borderColor: activeAccent },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={androidTextScale}
                  numberOfLines={1}
                  adjustsFontSizeToFit={!worldCupMode}
                  minimumFontScale={!worldCupMode ? 0.72 : undefined}
                  style={[styles.rolePillText, activeTheme && { color: activeTheme.accent }, isActive && { color: activeAccent }]}
                >
                  {role}
                </Text>
              </View>
            )) : null}
          </View>
        </>
      );

      return (
        <View key={row.id}>
          {onPress ? (
            <Pressable
              onPress={() => {
                if (rowsLocked) return;
                onPress(row);
              }}
              disabled={rowsLocked}
              style={({ pressed }) => [
                styles.row,
                clickableCards && styles.clickableRow,
                clickableCards && activeTheme && { borderColor: activeTheme.line, backgroundColor: themeColor('rgba(22, 163, 74, 0.06)', 'surface') },
                isActive && styles.selectedClickableRow,
                isActive && Platform.OS === 'android' && styles.selectedClickableRowAndroid,
                isActive && (activeTheme ? { backgroundColor: activeTheme.activeRow, borderColor: activeTheme.accent } : styles.dataRowActive),
                rowsLocked && styles.rowLocked,
                pressed && (clickableCards ? styles.clickableRowPressed : styles.pressed),
              ]}
            >
              {rowContent}
            </Pressable>
          ) : (
            <View style={[styles.row, isActive && styles.selectedStaticRow, isActive && (activeTheme ? { backgroundColor: activeTheme.activeRow } : styles.dataRowActive)]}>
              {rowContent}
            </View>
          )}
          {clickableCards ? (
            <View style={styles.clickableRowGap} />
          ) : (
            <View style={[styles.hsepThick, activeTheme && { backgroundColor: activeTheme.line }]} />
          )}
        </View>
      );
    });
  }, [androidCompact, androidTextScale, t, theme, rowsLocked, worldCupMode, themed]);

  const headerTextProps = androidCompact
    ? { adjustsFontSizeToFit: true, minimumFontScale: 0.58, numberOfLines: 1 as const, maxFontSizeMultiplier: 1.12 }
    : {};

  return (
    <View style={[styles.panel, androidCompact && styles.panelCompact, theme && { backgroundColor: theme.panel, borderColor: theme.line }]}>
      {worldCupMode && <View style={[styles.worldCupTopStripe, { backgroundColor: theme?.accent ?? ACCENT }]} />}
      <View style={[styles.sectionHeaderRow, androidCompact && styles.sectionHeaderRowCompact, FRAME_HEADING]}>
        {worldCupMode && <Shirt size={20} color={theme?.accent ?? ACCENT} />}
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit={androidCompact}
          minimumFontScale={0.75}
          maxFontSizeMultiplier={Platform.OS === 'android' ? 1.15 : undefined}
          style={[styles.sectionTitle, androidCompact && styles.sectionTitleCompact, theme && { color: theme.accent }]}
        >
          {t('playerPoolCandidates', 'Matching Players')}
        </Text>
        <View>
          <Pressable
            testID="players-sort-open"
            accessibilityRole="button"
            accessibilityState={{ expanded: sortOpen }}
            onPress={() => setSortOpen(true)}
            style={({ pressed }) => [
              styles.sortByButton,
              androidCompact && styles.sortByButtonCompact,
              theme && { backgroundColor: theme.card, borderColor: theme.line },
              pressed && styles.pressed,
            ]}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit={androidCompact}
              minimumFontScale={0.72}
              maxFontSizeMultiplier={Platform.OS === 'android' ? 1.1 : undefined}
              style={[styles.sortByButtonText, androidCompact && styles.sortByButtonTextCompact, theme && { color: theme.muted }]}
            >
              {sortLabel}
            </Text>
            <ChevronDown size={15} color={theme?.muted ?? MUTED} strokeWidth={2.2} />
          </Pressable>
        </View>
      </View>

      {error ? <Text maxFontSizeMultiplier={androidTextScale} style={styles.errorText}>{error}</Text> : null}

      {searching ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={theme?.accent ?? ACCENT} />
        </View>
      ) : (
        <View testID="explore-player-results" style={styles.table}>
          <View style={[styles.tableTopBorder, theme && { backgroundColor: theme.line }]} />

          <View style={styles.tableHeaderWrap}>
            <View style={[styles.row, styles.clickableHeaderRow, theme && { borderColor: theme.line, backgroundColor: themeColor('rgba(22, 163, 74, 0.09)', 'surface') }]}>
              <View style={[styles.cell, styles.detailCell, { flex: COL.name }]}>
                <Text {...headerTextProps} style={styles.thText}>{t('tblName', 'Name')}</Text>
              </View>
              <View style={[styles.vsep, theme && { backgroundColor: theme.line }]} />
              <View style={[styles.cell, styles.detailCell, { flex: COL.team }]}>
                <Text {...headerTextProps} style={styles.thText}>{t('tblTeam', 'Team')}</Text>
              </View>
              <View style={[styles.vsep, theme && { backgroundColor: theme.line }]} />
              <View style={[styles.cell, { flex: COL.age }]}>
                <Text {...headerTextProps} style={[styles.thText, androidCompact && styles.thTextCompact, { textAlign: 'center' }]}>{t('tblAge', 'Age')}</Text>
              </View>
              <View style={[styles.vsep, theme && { backgroundColor: theme.line }]} />
              <View style={[styles.cell, { flex: COL.roles }]}>
                <Text {...headerTextProps} style={[styles.thText, androidCompact && styles.thTextCompact, { textAlign: 'center' }]}>{t('tblRoles', 'Role')}</Text>
              </View>
            </View>
            <View style={styles.clickableRowGap} />
          </View>

          <View style={[styles.tableScrollWrap, { minHeight: candidateTableHeight }]}>
            <ScrollView
              style={{ maxHeight: candidateTableHeight }}
              contentContainerStyle={{ paddingRight: 5, paddingVertical: 4 }}
              scrollIndicatorInsets={Platform.OS === 'ios' ? { right: -5 } : undefined}
              nestedScrollEnabled
              bounces={false}
              scrollEnabled={!scrollLocked}
              showsVerticalScrollIndicator
            >
              {(sortedResults.length > 0 || (!seasonCandidates.length && !seasonSearching)) && renderRows(
                sortedResults,
                onSelectRow,
                selectedPlayerId,
                undefined,
                theme,
                undefined,
                true,
              )}
              {seasonCandidates.map(player => (
                <Pressable key={`history-${player.playerId}`} testID={`explore-history-only-${player.playerId}`}
                  accessibilityRole="button" accessibilityLabel={`${player.displayName}, ${t('careerHistory', 'Career History')}`}
                  onPress={() => onSelectSeason?.(player)}
                  style={({ pressed }) => [styles.row, styles.clickableRow, pressed && styles.clickableRowPressed]}>
                  <View style={[styles.cell, styles.detailCell, { flex: COL.name }]}>
                    <Text numberOfLines={2} style={styles.clubName}>{player.displayName}</Text>
                    <Text numberOfLines={1} style={styles.historyLink}>{t('careerHistory', 'Career History')}</Text>
                  </View>
                  <View style={styles.vsep} />
                  <View style={[styles.cell, styles.detailCell, { flex: COL.team }]}>
                    <Text numberOfLines={1} style={styles.clubName}>{tableCellValue(player.latestTeam)}</Text>
                    {!!player.latestSeason && <Text numberOfLines={1} style={styles.resultMeta}>{player.latestSeason}</Text>}
                  </View>
                  <View style={styles.vsep} />
                  <Text style={[styles.td, styles.cell, { flex: COL.age, textAlign: 'center' }]} />
                  <View style={styles.vsep} />
                  <Text numberOfLines={1} style={[styles.rolePillText, styles.cell, { flex: COL.roles, textAlign: 'center' }]}>{tableCellValue(rolePickerCode(player.latestPosition) || player.latestPosition)}</Text>
                </Pressable>
              ))}
              {seasonSearching && <ActivityIndicator color={ACCENT} style={styles.historyLoading} />}
            </ScrollView>
          </View>

          <View style={[styles.tableBottomBorder, theme && { backgroundColor: theme.line }]} />
        </View>
      )}

      <TutorialHint
        visible={tutorialStep === 'candidates'}
        title={t('tutorialCandidatesTitle', 'Matching Players')}
        body={t(
          'tutorialCandidatesBody',
          'Search results appear here. You can sort the matching players however you prefer and select the player who interests you.',
        )}
        actionLabel={t('tutorialContinueToCard', 'Continue to player card')}
        onAction={onTutorialContinue}
        onSkipAll={onTutorialSkipAll}
        arrow="none"
      />

      <TutorialHint
        visible={tutorialStep === 'viniciusReady'}
        title={t('tutorialViniciusReadyTitle', 'Matching Players')}
        body={t(
          'tutorialViniciusReadyBody',
          'Search results appear here. You can sort the matching players however you prefer and select the player who interests you. We selected Vinicius Junior as the second example.',
        )}
        actionLabel={t('tutorialShowMatchupCenter', 'Show Matchups')}
        onAction={onTutorialContinue}
        onSkipAll={onTutorialSkipAll}
        arrow="none"
      />

      <Modal
        transparent
        visible={sortOpen}
        animationType="fade"
        onRequestClose={() => setSortOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View testID="players-sort-dialog" style={[styles.modalCard, theme && { backgroundColor: theme.panel, borderColor: theme.line }]} accessibilityViewIsModal>
            <View style={[styles.modalHeader, theme && { backgroundColor: theme.card, borderColor: theme.line }]}>
              <Text accessibilityRole="header" style={styles.modalTitle}>{t('sortBy', 'Sort by')}</Text>
              <Pressable testID="players-sort-close" accessibilityRole="button" accessibilityLabel={t('close', 'Close')}
                onPress={() => setSortOpen(false)} style={({ pressed }) => [styles.modalClose, pressed && styles.pressed]}>
                <X size={20} color={theme?.muted ?? MUTED} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View accessibilityRole="radiogroup">
                {([
                  ['name', t('tblName', 'Name')],
                  ['team', t('tblTeam', 'Team')],
                  ['age', t('tblAge', 'Age')],
                  ['role', t('tblRoles', 'Role')],
                ] as Array<[CandidateSortKey, string]>).map(([key, label]) => {
                  const selected = sortKey === key;
                  return (
                    <Pressable key={key} testID={`players-sort-${key}`} accessibilityRole="radio" accessibilityState={{ checked: selected }}
                      onPress={() => { cycleSort(key); setSortOpen(false); }}
                      style={({ pressed }) => [styles.optionRow, selected && styles.optionRowActive,
                        theme && { backgroundColor: selected ? theme.accentSoft : theme.panel, borderColor: theme.line }, pressed && styles.pressed]}>
                      <Text style={[styles.optionText, selected && { color: theme?.accent ?? ACCENT }]}>{label}</Text>
                      {selected && <Check size={17} color={theme?.accent ?? ACCENT} />}
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

    </View>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {FRAME_TITLE, FRAME_STRIPE, FRAME_HEADING, TEXT, MUTED, LINE, JADE: ACCENT, CARD, DANGER, PANEL, RAIL, SELECTED, TABLE_HEADER, themeColor} = colors;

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
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 10,
  },
  sectionHeaderRowCompact: {
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 8,
  },
  sectionTitleCompact: {
    flexShrink: 1,
    minWidth: 0,
    marginBottom: 0,
  },
  worldCupTopStripe: { ...FRAME_STRIPE },
  sortByButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: CARD,
    borderRadius: 4,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  sortByButtonCompact: {
    maxWidth: 220,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  sortByButtonText: {
    color: MUTED,
    fontSize: 12,
    fontWeight: '700',
  },
  sortByButtonTextCompact: {
    flexShrink: 1,
    fontSize: 11,
  },
  pressed: {
    opacity: 0.92,
  },
  loadingWrap: {
    minHeight: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    color: DANGER,
    marginBottom: 12,
    fontSize: 13,
  },
  table: { marginTop: 10 },
  tableTopBorder: { height: 1, backgroundColor: LINE },
  tableBottomBorder: { height: 1, backgroundColor: LINE },
  tableHeaderWrap: {
    paddingRight: 5,
  },
  tableScrollWrap: {
    paddingRight: 1,
  },
  row: { width: '100%', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 2 },
  clickableRow: {
    minHeight: ROW_HEIGHT + 4,
    borderRadius: 0,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: PANEL,
    paddingHorizontal: 4,
    overflow: 'hidden',
  },
  clickableHeaderRow: {
    minHeight: ROW_HEIGHT + 4,
    borderRadius: 0,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: TABLE_HEADER,
    paddingHorizontal: 4,
    overflow: 'hidden',
  },
  clickableRowPressed: {
    transform: [{ scale: 0.992 }],
    backgroundColor: themeColor('rgba(22, 163, 74, 0.12)', 'surface'),
    borderColor: themeColor('rgba(36, 245, 166, 0.42)', 'border'),
  },
  selectedClickableRow: {
    backgroundColor: SELECTED,
    borderColor: LINE,
  },
  selectedClickableRowAndroid: {
    shadowOpacity: 0,
    elevation: 0,
  },
  selectedStaticRow: {
    backgroundColor: themeColor('rgba(36, 245, 166, 0.13)', 'surface'),
  },
  clickableRowGap: { height: 4 },
  clickableIndexText: {
    color: ACCENT,
    fontWeight: '900',
  },
  rowLocked: { opacity: 0.62 },
  hsepThick: { height: 2, backgroundColor: LINE },
  cell: { minWidth: 0, paddingVertical: 10, justifyContent: 'center' },
  nameCell: { paddingHorizontal: 8, textAlign: 'left', fontWeight: '600' },
  detailCell: { paddingHorizontal: 8, gap: 2 },
  clubName: { color: TEXT, fontSize: 12, fontWeight: '600' },
  resultMeta: { color: MUTED, fontSize: 10 },
  historyLink: { color: ACCENT, fontSize: 10, fontWeight: '600' },
  historyLoading: { marginVertical: 12 },
  thText: { color: MUTED, fontSize: 12, lineHeight: 15, fontWeight: '600' },
  thTextCompact: { fontSize: 12, lineHeight: 15 },
  td: { minWidth: 0, color: TEXT, flex: 1, fontSize: 12.5 },
  activeCellText: {
    color: TEXT,
    fontWeight: '800',
  },
  roleCellText: {
    color: ACCENT,
    fontWeight: '800',
    lineHeight: 16,
  },
  rolePillGroup: {
    minWidth: 0,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 0,
  },
  rolePill: {
    minWidth: 30,
    maxWidth: 46,
    flexShrink: 1,
    height: 22,
    borderRadius: 4,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 7,
  },
  rolePillWorldCup: {
    minWidth: 38,
    flexShrink: 0,
  },
  rolePillText: {
    minWidth: 0,
    color: ACCENT,
    fontSize: 10.5,
    fontWeight: '700',
    lineHeight: 13,
  },
  tdCompact: { fontSize: 11.2, lineHeight: 15 },
  indexCell: { textAlign: 'center' },
  vsep: { width: 1, alignSelf: 'stretch', backgroundColor: LINE, opacity: 0.9 },
  dataRowActive: {
    backgroundColor: SELECTED,
    borderColor: LINE,
  },
  emptyRow: {
    minHeight: ROW_HEIGHT * 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  emptyText: {
    color: MUTED,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: themeColor('rgba(0,0,0,0.55)', 'surface'),
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: { width: '100%', maxWidth: 460, maxHeight: '80%', alignSelf: 'center', flexShrink: 1,
    backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52,
    paddingLeft: 14, backgroundColor: RAIL, borderBottomWidth: 1, borderColor: LINE },
  modalTitle: { color: TEXT, fontSize: 16, fontWeight: '600', flex: 1 },
  modalClose: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  optionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    minHeight: 48, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: LINE, paddingHorizontal: 14, paddingVertical: 10 },
  optionRowActive: { backgroundColor: SELECTED },
  optionText: { color: TEXT, fontSize: 14, fontWeight: '600', flex: 1 },
});
  return {FRAME_TITLE, FRAME_STRIPE, FRAME_HEADING, TEXT, MUTED, LINE, ACCENT, CARD, PANEL, styles, themeColor};
});
