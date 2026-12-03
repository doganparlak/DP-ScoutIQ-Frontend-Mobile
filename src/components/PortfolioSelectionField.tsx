import { createThemedStyles, useThemedStyles } from '@/theme';
import { optionMatchesSearch, normalizeSearchText } from '@/utils/searchSuggestions';
import { Check, ChevronDown, X } from 'lucide-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Props = {
  testID: string;
  label: string;
  placeholder: string;
  options: (string | { key: string; name: string })[];
  single?: boolean;
  stableHeight?: boolean;
  loading?: boolean;
  error?: string;
  onOpen?: () => void;
  onRetry?: () => void;
  disabled?: boolean;
  value: string[];
  onChange: (value: string[]) => void;
};

export default function PortfolioSelectionField({ testID, label, placeholder, options, value, onChange, single = false, disabled = false, stableHeight = false, loading = false, error, onOpen, onRetry }: Props) {
  const { t } = useTranslation();
  const { styles, JADE, MUTED } = useThemedStyles(getStyles);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const close = () => {
    Keyboard.dismiss();
    setOpen(false);
  };
  const choices = options.map(option => typeof option === 'string' ? { key: option, name: option } : option);
  const display = value.map(key => choices.find(option => option.key === key)?.name).filter(Boolean).join(', ') || placeholder;
  const normalizedQuery = normalizeSearchText(query);
  const visible = choices.filter(option => optionMatchesSearch(option.name, normalizedQuery));

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${display}`}
        accessibilityState={{ expanded: open, disabled }}
        disabled={disabled}
        onPress={() => { Keyboard.dismiss(); setQuery(''); setOpen(true); onOpen?.(); }}
        style={[styles.control, styles.trigger, open && styles.focused, disabled && styles.disabled]}
      >
        <Text numberOfLines={1} style={[styles.value, !value.length && styles.placeholder]}>{display}</Text>
        <ChevronDown size={16} color={MUTED} />
      </Pressable>
      <Modal transparent visible={open} animationType={Platform.OS === 'ios' ? 'none' : 'fade'} onRequestClose={close}>
        <SafeAreaView style={styles.overlay}>
          <KeyboardAvoidingView style={styles.backdrop} behavior={stableHeight && Platform.OS === 'ios' ? 'padding' : undefined}>
            <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel={t('close', 'Close')} />
            <View testID={`${testID}-dialog`} style={[styles.panel, stableHeight && styles.fixedPanel]} accessibilityViewIsModal>
              <View style={styles.toolbar}>
                <Text accessibilityRole="header" style={styles.title}>{label}</Text>
                <Pressable style={styles.close} onPress={close} accessibilityRole="button" accessibilityLabel={t('close', 'Close')}>
                  <X size={20} color={MUTED} />
                </Pressable>
              </View>
              <TextInput
                testID={`${testID}-query`}
                autoCorrect={false}
                accessibilityLabel={t('portfolioSearchOptions')}
                placeholder={t('portfolioSearchOptions')}
                placeholderTextColor={MUTED}
                value={query}
                onChangeText={setQuery}
                style={[styles.control, styles.search]}
              />
              <FlatList
                style={stableHeight ? styles.fixedList : styles.list}
                data={visible}
                keyExtractor={option => option.key}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={loading ? <View style={styles.status} accessibilityLiveRegion="polite">
                  <ActivityIndicator color={JADE} /><Text style={styles.empty}>{t('proDirectOptionsLoading')}</Text>
                </View> : error ? <View style={styles.status}>
                  <Text style={styles.empty} accessibilityLiveRegion="polite">{error}</Text>
                  {onRetry && <Pressable accessibilityRole="button" onPress={onRetry} style={[styles.action, styles.selected]}>
                    <Text style={styles.done}>{t('proDirectOptionsRetry')}</Text>
                  </Pressable>}
                </View> : <Text style={styles.empty}>{t('portfolioNoOptions')}</Text>}
                renderItem={({ item, index }) => {
                  const checked = value.includes(item.key);
                  return (
                    <Pressable
                      testID={`portfolio-option-${index}`}
                      accessibilityRole={single ? 'radio' : 'checkbox'}
                      accessibilityState={single ? { selected: checked } : { checked }}
                      onPress={() => {
                        onChange(single ? [item.key] : checked ? value.filter(key => key !== item.key) : [...value, item.key]);
                        if (single) close();
                      }}
                      style={[styles.option, checked && styles.selected]}
                    >
                      <Text style={styles.value}>{item.name}</Text>
                      {checked && <Check size={17} color={JADE} />}
                    </Pressable>
                  );
                }}
              />
              <View style={styles.footer}>
                {(stableHeight || value.length > 0) && <Pressable testID={stableHeight ? `${testID}-clear` : undefined}
                  accessibilityRole="button" onPress={() => { onChange([]); if (single) close(); }}
                  style={styles.action}><Text style={styles.label}>{t('portfolioClear')}</Text></Pressable>}
                {!(stableHeight && single) && <Pressable testID="portfolio-picker-done" accessibilityRole="button" onPress={close} style={[styles.action, styles.selected]}><Text style={styles.done}>{t('portfolioPickerDone')}</Text></Pressable>}
              </View>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const getStyles = createThemedStyles(({ CARD, CONTROL_LINE, JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT }) => ({
  JADE,
  MUTED,
  styles: StyleSheet.create({
    field: { flex: 1, minWidth: 0, gap: 4 },
    label: { color: MUTED, fontSize: 12, fontWeight: '500' },
    control: { minHeight: 44, paddingHorizontal: 10, borderRadius: 4, borderWidth: 1, borderColor: CONTROL_LINE, backgroundColor: CARD },
    trigger: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    disabled: { opacity: 0.55 },
    focused: { borderColor: JADE },
    value: { flex: 1, color: TEXT, fontSize: 14, fontWeight: '500' },
    placeholder: { color: MUTED },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
    backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16 },
    panel: { width: '100%', maxWidth: 460, maxHeight: '82%', backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
    toolbar: { backgroundColor: RAIL, flexDirection: 'row', alignItems: 'center', paddingLeft: 12, borderBottomWidth: 1, borderBottomColor: LINE },
    title: { flex: 1, color: TEXT, fontSize: 17, fontWeight: '600' },
    close: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
    search: { margin: 12, color: TEXT },
    list: { flexGrow: 0 },
    fixedPanel: { height: '72%' },
    fixedList: { flex: 1 },
    status: { padding: 12, gap: 6, alignItems: 'flex-start' },
    option: { minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 7, gap: 8, borderBottomWidth: 1, borderBottomColor: LINE },
    selected: { backgroundColor: SELECTED },
    empty: { color: MUTED, padding: 12 },
    footer: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: LINE },
    action: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
    done: { color: JADE, fontWeight: '600' },
  }),
}));
