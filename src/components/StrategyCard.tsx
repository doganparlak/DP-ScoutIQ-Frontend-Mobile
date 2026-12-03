import { createThemedStyles, useThemedStyles } from '@/theme';
import { useEffect,useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';

import { loadStrategy,saveStrategy } from '@/storage';
import { useTranslation } from 'react-i18next';

const MIN_HEIGHT = 200;
const MAX_HEIGHT = 560;

interface Props {
  onSaved?: (value: string) => void;
  disabled?: boolean;
  tutorialPresetText?: string;
  setButtonDisabled?: boolean;
  textEditingDisabled?: boolean;
  allowParentScrollThroughInput?: boolean;
}

export default function StrategyCard({
  onSaved,
  disabled = false,
  tutorialPresetText,
  setButtonDisabled = false,
  textEditingDisabled = false,
  allowParentScrollThroughInput = false,
}: Props) {
  const { styles, MUTED } = useThemedStyles(getModuleTheme);

  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const editorHeight = Math.min(270, Math.max(MIN_HEIGHT, Math.round(height * 0.29)));

  const [text, setText] = useState('');                 // empty => show placeholder
  const [contentHeight, setContentHeight] = useState(0);
  const [focused, setFocused] = useState(false);
  const [showSetButton, setShowSetButton] = useState(true); // when false => locked (read-only)
  const [phMode, setPhMode] = useState<'initial' | 'empty'>('initial');

  const locked = !showSetButton;
  const resetDisabled = disabled || textEditingDisabled;
  const inputEditable = !disabled && !locked && !textEditingDisabled;
  const saveDisabled = disabled || setButtonDisabled;

  useEffect(() => {
    (async () => {
      if (tutorialPresetText) {
        setText(tutorialPresetText);
        setShowSetButton(true);
        setPhMode('initial');
        return;
      }
      const existing = (await loadStrategy()) ?? '';
      if (existing.trim().length) {
        setText(existing);
        setShowSetButton(false); // already set previously -> keep locked
        setPhMode('initial');
      } else {
        setText('');
        setShowSetButton(true);  // enable editing
        setPhMode('initial');    // default initial placeholder
      }
    })();
  }, [tutorialPresetText]);


  const placeholder =
    phMode === 'initial'
      ? t('strategyInitialPlaceholder', 'Write your playing plan…')
      : t('strategyEmptyPlaceholder', 'No strategy is set.');

  async function handleSet() {
    if (saveDisabled) return;
    Keyboard.dismiss();

    const value = text.trim();
    if (!value) {
      await saveStrategy('');
      setText('');
      setPhMode('empty');
      onSaved?.('');
    } else {
      await saveStrategy(value);
      onSaved?.(value);
      setPhMode('initial');
    }
    setShowSetButton(false);
  }

  async function handleReset() {
    if (resetDisabled) return;

    setText('');
    setPhMode('initial');
    await saveStrategy('');
    onSaved?.('');
    setShowSetButton(true);
  }

  return (
    <View style={styles.editor}>
      <View style={styles.intro}>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={styles.title}>{t('strategyEditorTitle', 'Playing Plan')}</Text>
          {locked && Boolean(text.trim()) && <Text style={styles.status}>{t('strategySavedLabel', 'Saved')}</Text>}
        </View>
        <Text style={styles.hint}>{t('strategyHint', 'Describe your team’s formation, playing style and squad needs.')}</Text>
      </View>
      <TextInput
        testID="strategy-editor"
        accessibilityLabel={t('strategyEditorTitle', 'Playing Plan')}
        style={[styles.input, focused && styles.focused, { height: Math.min(MAX_HEIGHT, Math.max(editorHeight, contentHeight)) }]}
        pointerEvents={allowParentScrollThroughInput ? 'none' : 'auto'}
        value={text}
        onChangeText={inputEditable ? setText : undefined}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        editable={inputEditable}
        selectTextOnFocus={inputEditable}
        placeholder={placeholder}
        placeholderTextColor={MUTED}
        multiline
        textAlignVertical="top"
        onContentSizeChange={event => setContentHeight(event.nativeEvent.contentSize.height + 28)}
      />
      {!locked && !tutorialPresetText && (
        <View style={styles.example}>
          <Text style={styles.exampleLabel}>{t('strategyExampleLabel', 'Example')}</Text>
          <Text style={styles.hint}>{t('strategyExampleText', 'We play a 4-3-3, press high and attack through the wings after regaining possession.')}</Text>
        </View>
      )}
      <View style={styles.actions}>
        <Pressable testID="strategy-reset" accessibilityRole="button" accessibilityState={{ disabled: resetDisabled }}
          onPress={() => void handleReset()} disabled={resetDisabled}
          style={({ pressed }) => [styles.button, styles.reset, resetDisabled && styles.disabled, pressed && styles.pressed]}>
          <Text style={styles.resetText}>{t('resetStrategy', 'Reset Strategy')}</Text>
        </Pressable>
        {showSetButton && (
          <Pressable testID="strategy-save" accessibilityRole="button" accessibilityState={{ disabled: saveDisabled }}
            onPress={() => void handleSet()} disabled={saveDisabled}
            style={({ pressed }) => [styles.button, styles.primary, saveDisabled && styles.disabled, pressed && styles.pressed]}>
            <Text style={styles.accentText}>{t('setStrategy', 'Set Strategy')}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const getModuleTheme = createThemedStyles(({ CARD, CONTROL_LINE, JADE, LINE, MUTED, PANEL, SELECTED, TEXT }) => ({
  MUTED,
  styles: StyleSheet.create({
    editor: { gap: 12 },
    intro: { gap: 5, marginBottom: 2 },
    heading: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
    title: { flexGrow: 1, color: TEXT, fontSize: 22, fontWeight: '600', letterSpacing: -0.4 },
    status: { color: JADE, fontSize: 12, fontWeight: '600' },
    hint: { color: MUTED, fontSize: 13, lineHeight: 19 },
    input: { color: TEXT, backgroundColor: CARD, borderColor: CONTROL_LINE, borderWidth: 1, padding: 14, fontSize: 15, lineHeight: 23 },
    focused: { borderColor: JADE },
    example: { gap: 4, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: PANEL, borderLeftWidth: 2, borderLeftColor: JADE },
    exampleLabel: { color: TEXT, fontSize: 12, lineHeight: 17, fontWeight: '600' },
    actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 8, borderTopWidth: 1, borderColor: LINE },
    button: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 7 },
    reset: { paddingHorizontal: 2 },
    resetText: { color: MUTED, fontSize: 13, fontWeight: '600' },
    primary: { backgroundColor: SELECTED, borderWidth: 1, borderColor: LINE },
    accentText: { color: JADE, fontSize: 13, fontWeight: '600' },
    pressed: { opacity: 0.72 },
    disabled: { opacity: 0.45 },
  }),
}));
