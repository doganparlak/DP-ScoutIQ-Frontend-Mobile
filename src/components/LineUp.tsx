import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { Check,ChevronDown,Plus,Shirt,X } from 'lucide-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import {
Image,
Modal,
Pressable,
ScrollView,
StyleSheet,
Text,
TextInput,
View,
} from 'react-native';


import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TutorialHint } from './Tutorial';

export type LineUpPlayer = {
  id: string;
  name: string;
  imageUrl?: string;
  age?: number;
  team?: string;
  rolesShort?: string[];
  potential?: number;
  form?: number;
};

type FormationGroup = {
  title: string;
  formations: string[];
};

const FORMATION_GROUPS: FormationGroup[] = [
  { title: 'Back 3', formations: ['3-4-3', '3-4-2-1', '3-4-1-2', '3-5-2', '3-1-4-2', '3-2-4-1', '3-6-1'] },
  { title: 'Back 4', formations: ['4-4-2', '4-4-1-1', '4-3-3', '4-2-3-1', '4-1-4-1', '4-3-2-1', '4-3-1-2', '4-2-2-2', '4-5-1', '4-1-2-1-2 (Diamond)', '4-2-4'] },
  { title: 'Back 5', formations: ['5-3-2', '5-4-1', '5-2-3', '5-2-2-1', '5-3-1-1'] },
  { title: 'Back 6', formations: ['6-3-1', '6-2-2', '6-1-3', '6-4-0'] },
];

const DEFAULT_FORMATION = '4-3-3';
// The legacy phone layout showed roughly 344 points of pitch width at 620 points tall.
const PHONE_PITCH_ASPECT_RATIO = 344 / 620;

const POSITION_GROUPS = {
  GOALKEEPING: ['GK'],
  DEFENSE: ['LB', 'LCB', 'CB', 'RCB', 'RB', 'LWB', 'RWB'],
  MIDFIELD: ['LM', 'LDM', 'LCM', 'LAM', 'CM', 'CAM', 'CDM', 'RDM', 'RCM', 'RAM', 'RM'],
  ATTACK: ['LW', 'RW', 'LCF', 'CF', 'RCF'],
} as const;

function positionGroup(position?: string) {
  if (!position) return null;
  for (const [group, positions] of Object.entries(POSITION_GROUPS)) {
    if ((positions as readonly string[]).includes(position)) return group;
  }
  return null;
}

function hasAbbreviation(token: string) {
  return /[.]/.test(token);
}

function displayLineupName(name: string) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  const lastName = parts.filter((part) => !hasAbbreviation(part)).at(-1) || parts.at(-1) || parts[0];
  return lastName.length > 8 ? parts[0] : lastName;
}

function rowLabels(count: number, rowIndex: number, totalRows: number) {
  if (rowIndex === 0) return defensiveLabels(count);
  if (rowIndex === totalRows - 1) return attackingLabels(count);
  if (totalRows > 3 && rowIndex === totalRows - 2) return attackingMidLabels(count);
  return midfieldLabels(count);
}

function defensiveLabels(count: number) {
  if (count === 3) return ['LCB', 'CB', 'RCB'];
  if (count === 4) return ['LB', 'LCB', 'RCB', 'RB'];
  if (count === 5) return ['LWB', 'LCB', 'CB', 'RCB', 'RWB'];
  if (count === 6) return ['LWB', 'LCB', 'LCB', 'RCB', 'RCB', 'RWB'];
  return Array.from({ length: count }, (_, i) => `D${i + 1}`);
}

function midfieldLabels(count: number) {
  if (count === 1) return ['CDM'];
  if (count === 2) return ['LCM', 'RCM'];
  if (count === 3) return ['LCM', 'CM', 'RCM'];
  if (count === 4) return ['LM', 'LCM', 'RCM', 'RM'];
  if (count === 5) return ['LM', 'LCM', 'CM', 'RCM', 'RM'];
  if (count === 6) return ['LM', 'LCM', 'LCM', 'RCM', 'RCM', 'RM'];
  return Array.from({ length: count }, (_, i) => `M${i + 1}`);
}

function attackingMidLabels(count: number) {
  if (count === 1) return ['CAM'];
  if (count === 2) return ['LAM', 'RAM'];
  if (count === 3) return ['LAM', 'CAM', 'RAM'];
  return midfieldLabels(count);
}

function attackingLabels(count: number) {
  if (count === 0) return [];
  if (count === 1) return ['CF'];
  if (count === 2) return ['LCF', 'RCF'];
  if (count === 3) return ['LW', 'CF', 'RW'];
  if (count === 4) return ['LW', 'LCF', 'RCF', 'RW'];
  return Array.from({ length: count }, (_, i) => `A${i + 1}`);
}

function buildSlots(formation: string) {
  const rows = (formation.match(/\d+/g) || []).map((value) => Number(value)).filter((value) => Number.isFinite(value));
  const out: { id: string; label: string; row: number }[] = [{ id: 'gk-0', label: 'GK', row: 0 }];
  rows.forEach((count, rowIndex) => {
    const labels = rowLabels(count, rowIndex, rows.length);
    labels.forEach((label, slotIndex) => {
      out.push({
        id: `r${rowIndex}-${slotIndex}`,
        label,
        row: rowIndex + 1,
      });
    });
  });
  return out;
}

function playerSubtitle(player: LineUpPlayer) {
  const bits = [
    player.rolesShort?.slice(0, 2).join(', '),
    player.team,
    typeof player.age === 'number' ? `${player.age}` : undefined,
  ].filter(Boolean);
  return bits.join('  •  ');
}

function formatFormValue(form?: number) {
  if (typeof form !== 'number' || !Number.isFinite(form)) return '-';
  return Number.isInteger(form) ? String(form) : form.toFixed(1);
}

function LineUpPortrait({ player, iconSize, color }: { player?: LineUpPlayer; iconSize: number; color: string }) {
  const {styles} = useThemedStyles(getModuleTheme);
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => setFailed(false), [player?.id, player?.imageUrl]);
  return player?.imageUrl && !failed
    ? <Image source={{uri: player.imageUrl}} accessibilityLabel={player.name} resizeMode="cover" style={styles.playerPortrait} onError={() => setFailed(true)} />
    : <Shirt size={iconSize} color={color} strokeWidth={2.3} />;
}

export default function LineUp({
  visible,
  players,
  onClose,
  tutorialVisible = false,
  onTutorialNext,
  onTutorialSkip,
}: {
  visible: boolean;
  players: LineUpPlayer[];
  onClose: () => void;
  tutorialVisible?: boolean;
  onTutorialNext?: () => void;
  onTutorialSkip?: () => void;
}) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, ACCENT, MUTED, TEXT} = themed;

  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [teamName, setTeamName] = React.useState('');
  const [formation, setFormation] = React.useState(DEFAULT_FORMATION);
  const [formationOpen, setFormationOpen] = React.useState(false);
  const [assignments, setAssignments] = React.useState<Record<string, string | undefined>>({});
  const [activeSlotId, setActiveSlotId] = React.useState<string | null>(null);

  const slots = React.useMemo(() => buildSlots(formation), [formation]);
  const activeSlot = slots.find((slot) => slot.id === activeSlotId);
  const playersById = React.useMemo(
    () => new Map(players.map((player) => [player.id, player])),
    [players],
  );
  const assignedPlayers = React.useMemo(() => {
    return new Map(
      slots
        .map((slot) => [slot.id, playersById.get(assignments[slot.id] || '')] as const)
        .filter((entry): entry is readonly [string, LineUpPlayer] => Boolean(entry[1])),
    );
  }, [assignments, playersById, slots]);

  const rows = React.useMemo(() => {
    const grouped = new Map<number, typeof slots>();
    slots.forEach((slot) => {
      const row = grouped.get(slot.row) ?? [];
      row.push(slot);
      grouped.set(slot.row, row);
    });
    return Array.from(grouped.entries()).sort((a, b) => b[0] - a[0]).map((entry) => entry[1]);
  }, [slots]);

  const teamPower = React.useMemo(() => {
    const total = slots.reduce((sum, slot) => {
      const player = playersById.get(assignments[slot.id] || '');
      const form = typeof player?.form === 'number' ? player.form : 0;
      if (!player || !form) return sum;
      const slotGroup = positionGroup(slot.label);
      const playerGroups = (player.rolesShort || []).map(positionGroup).filter(Boolean);
      if (!playerGroups.length) return sum + form;
      const playerMatchesGroup = playerGroups.some((group) => group === slotGroup);
      return sum + (playerMatchesGroup ? form : form / 2);
    }, 0);
    return total / 11;
  }, [assignments, playersById, slots]);

  React.useEffect(() => {
    if (!visible) return;
    setAssignments((current) => {
      const next: Record<string, string | undefined> = {};
      slots.forEach((slot) => {
        next[slot.id] = current[slot.id];
      });
      return next;
    });
  }, [slots, visible]);

  const assignPlayer = (playerId?: string) => {
    if (!activeSlotId) return;
    setAssignments((current) => {
      const currentSlots = new Set(slots.map((slot) => slot.id));
      if (
        playerId &&
        Object.entries(current).some(([slotId, assignedPlayerId]) => (
          currentSlots.has(slotId) && slotId !== activeSlotId && assignedPlayerId === playerId
        ))
      ) {
        return current;
      }
      return { ...current, [activeSlotId]: playerId };
    });
    setActiveSlotId(null);
  };

  const resetLineup = () => setAssignments({});

  const selectFormation = (item: string) => {
    const nextSlots = buildSlots(item);
    const nextSlotIds = new Set(nextSlots.map((slot) => slot.id));
    setAssignments((current) => {
      const next: Record<string, string | undefined> = {};
      nextSlots.forEach((slot) => {
        next[slot.id] = current[slot.id];
      });
      return next;
    });
    setActiveSlotId((current) => {
      if (current && nextSlotIds.has(current)) return current;
      return null;
    });
    setFormation(item);
    setFormationOpen(false);
  };

  const pickerPlayers = React.useMemo(() => {
    const assignedElsewhere = new Set(
      Array.from(assignedPlayers.entries())
        .filter(([slotId]) => slotId !== activeSlotId)
        .map(([, player]) => player.id),
    );
    return players.filter((player) => !assignedElsewhere.has(player.id));
  }, [activeSlotId, assignedPlayers, players]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen"
      statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={[styles.screen, {
        paddingTop: insets.top, paddingBottom: insets.bottom,
        paddingLeft: insets.left, paddingRight: insets.right,
      }]}>
        <View style={styles.workspace}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>{t('lineupTitle', 'Lineup Builder')}</Text>
            <Pressable testID="lineup-close" accessibilityRole="button" accessibilityLabel={t('close', 'Close')}
              onPress={onClose} style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}>
              <X size={21} color={MUTED} strokeWidth={2} />
            </Pressable>
          </View>

          {tutorialVisible ? (
            <View style={styles.tutorialWrap}>
              <TutorialHint
                visible
                title={t('tutorialLineupModalTitle', 'Build your XI')}
                body={t(
                  'tutorialLineupModalBody',
                  'Choose a formation, name your team, and tap pitch slots to assign players from your portfolio.',
                )}
                actionLabel={t('next', 'Next')}
                onAction={onTutorialNext}
                onSkipAll={onTutorialSkip}
                arrow="none"
              />
            </View>
          ) : null}

          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.formationPanel}>
              <View style={styles.panelHeader}>
                <Text style={styles.panelTitle}>{t('lineupSetup', 'Lineup setup')}</Text>
                <Pressable accessibilityRole="button" onPress={resetLineup} style={({ pressed }) => [styles.resetButton, pressed && styles.pressed]}>
                  <Text style={styles.resetText}>{t('lineupClear', 'Clear')}</Text>
                </Pressable>
              </View>

              <View style={styles.setupGrid}>
                <View style={styles.setupCol}>
                  <Text style={styles.inputLabel}>{t('lineupTeamName', 'Team name')}</Text>
                  <TextInput
                    accessibilityLabel={t('lineupTeamName', 'Team name')}
                    value={teamName}
                    onChangeText={(value) => setTeamName(value.slice(0, 15))}
                    maxLength={15}
                    placeholder={t('lineupTeamNamePlaceholder', 'Name your team')}
                    placeholderTextColor={MUTED}
                    style={styles.teamInput}
                  />
                </View>

                <View style={styles.setupCol}>
                  <Text style={styles.inputLabel}>{t('lineupFormation', 'Formation')}</Text>
                  <Pressable
                    testID="lineup-formation"
                    accessibilityRole="button"
                    accessibilityLabel={t('lineupFormation', 'Formation')}
                    accessibilityState={{ expanded: formationOpen }}
                    onPress={() => setFormationOpen((open) => !open)}
                    style={({ pressed }) => [styles.dropdownButton, pressed && styles.pressed]}
                  >
                    <Text style={styles.dropdownText}>{formation}</Text>
                    <ChevronDown
                      size={18}
                      color={ACCENT}
                      strokeWidth={2.5}
                      style={formationOpen ? styles.dropdownIconOpen : undefined}
                    />
                  </Pressable>
                </View>
              </View>

              {formationOpen ? (
                <View style={styles.dropdownMenu}>
                  {FORMATION_GROUPS.map((group) => (
                    <View key={group.title} style={styles.groupBlock}>
                      <Text style={styles.groupTitle}>{t(`lineup${group.title.replace(/\s/g, '')}`, group.title)}</Text>
                      <View style={styles.formationGrid}>
                        {group.formations.map((item) => {
                          const active = item === formation;
                          return (
                            <Pressable
                              key={item}
                              testID={`lineup-formation-${item}`}
                              accessibilityRole="button"
                              accessibilityState={{ selected: active }}
                              onPress={() => selectFormation(item)}
                              style={({ pressed }) => [
                                styles.formationChip,
                                active ? styles.formationChipActive : styles.formationChipInactive,
                                pressed && styles.pressed,
                              ]}
                            >
                              <Text style={active ? styles.formationChipTextActive : styles.formationChipText}>
                                {item}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>

            <View style={styles.pitchPanel}>
              <View style={styles.pitchHeader}>
                <Text numberOfLines={1} style={styles.pitchTeamName}>
                  {teamName.trim() || t('lineupUntitledTeam', 'Untitled XI')}
                </Text>
                <View style={styles.pitchPowerWrap}>
                  <Text style={styles.pitchPowerLabel}>{t('lineupTeamPower', 'Team power')}</Text>
                  <Text style={styles.pitchPowerValue}>{Math.round(teamPower)}</Text>
                </View>
                <Text style={styles.pitchFormation}>{formation}</Text>
              </View>
              <View style={[styles.pitch, { minHeight: Math.max(560, 28 + rows.length * 100) }]}>
                <View style={styles.pitchMarkings} pointerEvents="none">
                  <View style={styles.halfwayLine} />
                  <View style={styles.centerCircle} />
                  <View style={styles.centerSpot} />
                  <View style={styles.penaltyAreaTop} />
                  <View style={styles.goalAreaTop} />
                  <View style={styles.penaltySpotTop} />
                  <View style={styles.penaltyArcTop} />
                  <View style={styles.goalTop} />
                  <View style={styles.penaltyAreaBottom} />
                  <View style={styles.goalAreaBottom} />
                  <View style={styles.penaltySpotBottom} />
                  <View style={styles.penaltyArcBottom} />
                  <View style={styles.goalBottom} />
                  <View style={[styles.cornerArc, styles.cornerTopLeft]} />
                  <View style={[styles.cornerArc, styles.cornerTopRight]} />
                  <View style={[styles.cornerArc, styles.cornerBottomLeft]} />
                  <View style={[styles.cornerArc, styles.cornerBottomRight]} />
                </View>
                {rows.map((row, rowIndex) => {
                  const compactRow = row.length >= 5;
                  return (
                    <View key={`row-${rowIndex}`} style={[styles.pitchRow, compactRow && styles.pitchRowCompact]}>
                      {row.map((slot) => {
                        const player = playersById.get(assignments[slot.id] || '');
                        return (
                          <Pressable
                            key={slot.id}
                            testID={`lineup-slot-${slot.id}`}
                            accessibilityRole="button"
                            accessibilityLabel={player ? `${slot.label}, ${player.name}` : slot.label}
                            onPress={() => setActiveSlotId(slot.id)}
                            style={({ pressed }) => [
                              styles.slot,
                              player ? styles.slotFilled : styles.slotEmpty,
                              compactRow && styles.slotCompact,
                              pressed && styles.slotPressed,
                            ]}
                          >
                            {player ? (
                              <>
                                <View style={styles.slotPortrait}>
                                  <LineUpPortrait player={player} iconSize={23} color={ACCENT} />
                                  {Number.isFinite(player.form) && (
                                    <Text numberOfLines={1} style={styles.slotForm}>{formatFormValue(player.form)}</Text>
                                  )}
                                </View>
                                <Text numberOfLines={1} style={styles.slotName}>
                                  {displayLineupName(player.name)}
                                </Text>
                              </>
                            ) : (
                              <>
                                <Plus size={20} color={ACCENT} strokeWidth={1.7} />
                                <Text numberOfLines={1} style={styles.slotPosition}>{slot.label}</Text>
                              </>
                            )}
                          </Pressable>
                        );
                      })}
                    </View>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          <Modal transparent visible={!!activeSlotId} animationType="fade" onRequestClose={() => setActiveSlotId(null)}>
            <View style={styles.pickerBackdrop}>
              <View testID="lineup-player-picker" style={styles.pickerCard} accessibilityViewIsModal>
                <View style={styles.pickerHeader}>
                  <View style={styles.pickerHeading}>
                    <Text accessibilityRole="header" style={styles.pickerTitle}>
                      {t('lineupPickPlayer', 'Pick a player')}
                    </Text>
                    <Text style={styles.pickerSubtitle}>
                      {activeSlot
                        ? t('lineupPickForSlot', 'Slot: {{slot}}', { slot: activeSlot.label })
                        : ''}
                    </Text>
                  </View>
                  <Pressable testID="lineup-picker-close" accessibilityRole="button" accessibilityLabel={t('close', 'Close')} style={styles.closeButton} onPress={() => setActiveSlotId(null)}>
                    <X size={20} color={MUTED} strokeWidth={2} />
                  </Pressable>
                </View>

                <ScrollView style={styles.playerList}>
                  {pickerPlayers.length ? (
                    pickerPlayers.map((player) => {
                      const selected = assignments[activeSlotId || ''] === player.id;
                      return (
                        <Pressable
                          key={player.id}
                          testID={`lineup-player-${player.id}`}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          onPress={() => assignPlayer(player.id)}
                          style={({ pressed }) => [
                            styles.playerOption,
                            selected && styles.playerOptionSelected,
                            pressed && styles.pressed,
                          ]}
                        >
                          <View style={styles.pickerPortrait}>
                            <LineUpPortrait player={player} iconSize={16} color={selected ? TEXT : ACCENT} />
                          </View>
                          <View style={styles.playerOptionMain}>
                            <Text numberOfLines={1} style={styles.playerOptionName}>{player.name}</Text>
                            <Text numberOfLines={1} style={styles.playerOptionMeta}>{playerSubtitle(player)}</Text>
                          </View>
                          <View style={styles.playerFormChip}>
                            <Text style={styles.playerFormLabel}>{t('lineupFormShort', 'Form')}</Text>
                            <Text style={styles.playerFormValue}>{formatFormValue(player.form)}</Text>
                          </View>
                          {selected ? <Check size={18} color={ACCENT} strokeWidth={2.4} /> : null}
                        </Pressable>
                      );
                    })
                  ) : (
                    <Text style={styles.emptyText}>
                      {t('lineupNoPlayers', 'Add players to your portfolio first.')}
                    </Text>
                  )}
                </ScrollView>
                {!!activeSlotId && !!assignments[activeSlotId] && (
                  <View style={styles.pickerFooter}>
                    <Pressable testID="lineup-picker-clear" accessibilityRole="button"
                      onPress={() => assignPlayer(undefined)} style={styles.clearSlotButton}>
                      <Text style={styles.clearSlotText}>{t('lineupClearSlot', 'Clear this slot')}</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            </View>
          </Modal>
        </View>
      </View>
    </Modal>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {JADE: ACCENT, BG, CARD, CONTROL_LINE, DANGER, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT} = colors;
  const light = colors.mode === 'light';
  const pitchLine = light ? '#829B8F' : '#456755';

  const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG },
  workspace: { flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' },
  header: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    backgroundColor: RAIL,
    borderBottomWidth: 1,
    borderBottomColor: LINE,
  },
  title: { flex: 1, color: TEXT, fontSize: 23, fontWeight: '700', letterSpacing: -0.4 },
  closeButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, gap: 14, paddingBottom: 24 },
  tutorialWrap: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: LINE,
  },
  formationPanel: {
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: PANEL,
    padding: 12,
    gap: 10,
  },
  panelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  panelTitle: { color: TEXT, fontWeight: '700', fontSize: 15 },
  setupGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  setupCol: { flexBasis: '48%', flexGrow: 1, gap: 6, minWidth: 124 },
  inputLabel: { color: MUTED, fontSize: 12 },
  teamInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: CONTROL_LINE,
    backgroundColor: CARD,
    color: TEXT,
    paddingHorizontal: 12,
    fontWeight: '600',
  },
  dropdownButton: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: CONTROL_LINE,
    backgroundColor: CARD,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  dropdownText: { color: TEXT, fontWeight: '900' },
  dropdownIconOpen: { transform: [{ rotate: '180deg' }] },
  dropdownMenu: {
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: PANEL,
    padding: 10,
    gap: 10,
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: PANEL,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  resetText: { color: MUTED, fontSize: 12, fontWeight: '800' },
  groupBlock: { gap: 7 },
  groupTitle: { color: TEXT, fontSize: 12, fontWeight: '900' },
  formationGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  formationChip: {
    minWidth: 70,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  formationChipActive: { borderColor: ACCENT, backgroundColor: SELECTED },
  formationChipInactive: { borderColor: LINE, backgroundColor: PANEL },
  formationChipText: { color: MUTED, fontWeight: '900', fontSize: 12 },
  formationChipTextActive: { color: ACCENT, fontWeight: '900', fontSize: 12 },
  pitch: {
    width: '100%',
    alignSelf: 'center',
    maxWidth: 590,
    aspectRatio: PHONE_PITCH_ASPECT_RATIO,
    maxHeight: 720,
    borderWidth: 2,
    borderColor: pitchLine,
    backgroundColor: light ? '#E3F0E8' : '#192C25',
    paddingVertical: 16,
    paddingHorizontal: 8,
    gap: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  pitchMarkings: {
    ...StyleSheet.absoluteFillObject,
  },
  halfwayLine: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    height: 1.4,
    backgroundColor: pitchLine,
  },
  centerCircle: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 112,
    height: 112,
    marginTop: -56,
    marginLeft: -56,
    borderRadius: 56,
    borderWidth: 1.5,
    borderColor: pitchLine,
  },
  centerSpot: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 6,
    height: 6,
    marginLeft: -3,
    marginTop: -3,
    borderRadius: 3,
    backgroundColor: pitchLine,
  },
  penaltyAreaTop: {
    position: 'absolute',
    top: 0,
    left: '18%',
    width: '64%',
    height: 96,
    borderWidth: 1.5,
    borderTopWidth: 0,
    borderColor: pitchLine,
  },
  goalAreaTop: {
    position: 'absolute',
    top: 0,
    left: '34%',
    width: '32%',
    height: 42,
    borderWidth: 1.5,
    borderTopWidth: 0,
    borderColor: pitchLine,
  },
  penaltySpotTop: {
    position: 'absolute',
    top: 70,
    left: '50%',
    width: 5,
    height: 5,
    marginLeft: -2.5,
    borderRadius: 2.5,
    backgroundColor: pitchLine,
  },
  penaltyArcTop: {
    position: 'absolute',
    top: 96,
    left: '50%',
    width: 76,
    height: 38,
    marginLeft: -38,
    borderBottomLeftRadius: 38,
    borderBottomRightRadius: 38,
    borderWidth: 1.5,
    borderTopWidth: 0,
    borderColor: pitchLine,
  },
  goalTop: {
    position: 'absolute',
    top: -7,
    left: '42%',
    width: '16%',
    height: 7,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderColor: pitchLine,
  },
  penaltyAreaBottom: {
    position: 'absolute',
    bottom: 0,
    left: '18%',
    width: '64%',
    height: 96,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderColor: pitchLine,
  },
  goalAreaBottom: {
    position: 'absolute',
    bottom: 0,
    left: '34%',
    width: '32%',
    height: 42,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderColor: pitchLine,
  },
  penaltySpotBottom: {
    position: 'absolute',
    bottom: 70,
    left: '50%',
    width: 5,
    height: 5,
    marginLeft: -2.5,
    borderRadius: 2.5,
    backgroundColor: pitchLine,
  },
  penaltyArcBottom: {
    position: 'absolute',
    bottom: 96,
    left: '50%',
    width: 76,
    height: 38,
    marginLeft: -38,
    borderTopLeftRadius: 38,
    borderTopRightRadius: 38,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderColor: pitchLine,
  },
  goalBottom: {
    position: 'absolute',
    bottom: -7,
    left: '42%',
    width: '16%',
    height: 7,
    borderWidth: 1.5,
    borderTopWidth: 0,
    borderColor: pitchLine,
  },
  cornerArc: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderColor: pitchLine,
  },
  cornerTopLeft: {
    top: 0,
    left: 0,
    borderRightWidth: 1.8,
    borderBottomWidth: 1.8,
    borderTopWidth: 0,
    borderLeftWidth: 0,
    borderBottomRightRadius: 16,
  },
  cornerTopRight: {
    top: 0,
    right: 0,
    borderLeftWidth: 1.8,
    borderBottomWidth: 1.8,
    borderTopWidth: 0,
    borderRightWidth: 0,
    borderBottomLeftRadius: 16,
  },
  cornerBottomLeft: {
    bottom: 0,
    left: 0,
    borderRightWidth: 1.8,
    borderTopWidth: 1.8,
    borderBottomWidth: 0,
    borderLeftWidth: 0,
    borderTopRightRadius: 16,
  },
  cornerBottomRight: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 1.8,
    borderTopWidth: 1.8,
    borderBottomWidth: 0,
    borderRightWidth: 0,
    borderTopLeftRadius: 16,
  },
  pitchPanel: { width: '100%', maxWidth: 592, alignSelf: 'center', borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
  pitchHeader: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pitchTeamName: { flex: 1, minWidth: 0, color: TEXT, fontWeight: '700', fontSize: 13 },
  pitchFormation: { color: MUTED, fontWeight: '600', fontSize: 12 },
  pitchPowerWrap: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  pitchPowerLabel: { color: MUTED, fontSize: 11.5, fontWeight: '900' },
  pitchPowerValue: { color: ACCENT, fontSize: 11.5, fontWeight: '900' },
  pitchRow: {
    flex: 1,
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    gap: 5,
  },
  pitchRowCompact: {
    gap: 3,
    justifyContent: 'space-between',
  },
  slot: {
    width: 76,
    height: 92,
    flexShrink: 1,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 3,
  },
  slotEmpty: { borderColor: pitchLine, borderStyle: 'dashed', backgroundColor: CARD },
  slotFilled: { borderColor: ACCENT, backgroundColor: PANEL, paddingHorizontal: 0, gap: 0, overflow: 'hidden' },
  slotCompact: { width: 58 },
  slotPressed: { backgroundColor: SELECTED },
  slotPosition: { color: MUTED, fontSize: 10, fontWeight: '600' },
  slotPortrait: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', backgroundColor: SELECTED },
  playerPortrait: { width: '100%', height: '100%' },
  slotName: { width: '100%', paddingVertical: 5, paddingHorizontal: 3, textAlign: 'center', color: TEXT, fontSize: 11, fontWeight: '700' },
  slotForm: { position: 'absolute', right: 3, bottom: 3, paddingHorizontal: 3, paddingVertical: 2, backgroundColor: PANEL, color: ACCENT, fontSize: 9, fontWeight: '700', fontVariant: ['tabular-nums'] },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  pickerCard: {
    width: '100%', maxWidth: 460, maxHeight: '82%', flexShrink: 1,
    borderWidth: 1, borderColor: LINE, backgroundColor: PANEL,
  },
  pickerHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 14, paddingRight: 4,
    backgroundColor: RAIL, borderBottomWidth: 1, borderColor: LINE, minHeight: 60 },
  pickerHeading: { flex: 1, minWidth: 0, paddingVertical: 9, gap: 3 },
  pickerTitle: { color: TEXT, fontSize: 16, fontWeight: '600' },
  pickerSubtitle: { color: MUTED, fontSize: 12, lineHeight: 17 },
  pickerFooter: { borderTopWidth: 1, borderColor: LINE, paddingHorizontal: 12, paddingVertical: 6, alignItems: 'flex-end' },
  clearSlotButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 },
  clearSlotText: { color: DANGER, fontSize: 13, fontWeight: '600' },
  playerList: { maxHeight: 380, flexShrink: 1 },
  playerOption: {
    minHeight: 62, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: LINE, backgroundColor: PANEL,
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8,
  },
  playerOptionSelected: { backgroundColor: SELECTED },
  pickerPortrait: {
    width: 40, height: 44, borderWidth: 1, borderColor: LINE, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center', backgroundColor: RAIL,
  },
  playerOptionMain: { flex: 1, minWidth: 0 },
  playerOptionName: { color: TEXT, fontSize: 14, fontWeight: '600' },
  playerOptionMeta: { color: MUTED, fontSize: 12, lineHeight: 17, marginTop: 2 },
  playerFormChip: {
    minWidth: 54,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: CARD,
    paddingHorizontal: 8,
    paddingVertical: 5,
    alignItems: 'center',
  },
  playerFormLabel: { color: MUTED, fontSize: 9, fontWeight: '600' },
  playerFormValue: { color: ACCENT, fontSize: 13, fontWeight: '900', marginTop: 1 },
  emptyText: { color: MUTED, textAlign: 'center', paddingVertical: 18, fontWeight: '800' },
  pressed: { opacity: 0.86 },
});
  return {ACCENT, MUTED, TEXT, styles};
});
