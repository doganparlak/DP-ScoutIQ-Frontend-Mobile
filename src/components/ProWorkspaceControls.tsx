import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { ArrowLeft } from 'lucide-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard,Pressable,ScrollView,StyleSheet,Text,TextInput,View } from 'react-native';

import type { PlayerData } from '@/services/api';
import { fold } from './LeaguePerformanceControls';
export type DiscoveryContext = {strategy:string;expectations:string;priorities:{category:string;importance:'important'|'decisive';metrics:string[]}[]};
export type ProPlayerEntry = {id: string; player: PlayerData; discoveryContext?:DiscoveryContext; discoveryIdentity?:string};
export type ProInspection = {entry: ProPlayerEntry; sourceStats?: {metric: string; value: number | string}[]; matchCount?: number};
export const workspaceRequestId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

export function ProButton({ label, onPress, disabled = false, back = false, primary = false, toolbar = false, testID }: {
  label: string; onPress: () => void; disabled?: boolean; back?: boolean;
  primary?: boolean; toolbar?: boolean; testID?: string;
}) {
  const { styles, JADE } = useThemedStyles(getModuleTheme);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [
        styles.button, toolbar && styles.toolbarButton,
        (primary || pressed) && styles.primaryButton, disabled && styles.disabledButton,
      ]}>
      {back && <ArrowLeft size={16} color={JADE} />}
      <Text style={[styles.buttonText, primary && styles.primaryText, toolbar && styles.toolbarText]}>{label}</Text>
    </Pressable>
  );
}
export function ProTrialHint({trial=false,action}:{trial?:boolean;action?:string}) {
  const themed = useThemedStyles(getModuleTheme);
  const {proStyles} = themed;

  const {i18n}=useTranslation(),tr=i18n.language.startsWith('tr');
  if(!trial)return null;
  return <Text style={proStyles.hint}>{action?`${action}: `:''}{tr?'Yeni analiz 1 kredi kullanır. Aynı analizi tekrar açmak ücretsizdir.':'A new analysis uses 1 credit. Reopening the same analysis is free.'}</Text>;
}
export function ProFilterInput({
  label, value, onChange, placeholder, options = [], chipOptions = [], pillsOnly = false,
  disabled = false, workspace = false, testID, onSubmit,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  options?: string[];
  chipOptions?: string[];
  pillsOnly?: boolean;
  disabled?: boolean;
  workspace?: boolean;
  testID?: string;
  onSubmit?: () => void;
}) {
  const {styles, MUTED, TEXT, ACCENT, LINE, CARD, themeColor} = useThemedStyles(getModuleTheme);
  const [focused, setFocused] = React.useState(false);
  const choices = (pillsOnly ? options : chipOptions).filter(option => !value.trim() || fold(option).includes(fold(value)));
  const suggestions = !pillsOnly && focused && value.trim()
    ? options.filter(option => fold(option).includes(fold(value)) && option !== value).slice(0, 5)
    : [];

  return (
    <View style={[styles.filterField, workspace && styles.workspaceFilterField]}>
      <Text style={workspace ? styles.workspaceFilterLabel : styles.hint}>{label}</Text>
      <TextInput testID={testID} accessibilityLabel={label}
        style={[styles.input, workspace && styles.workspaceInput, workspace && focused && styles.workspaceFocus]}
        value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={MUTED}
        editable={!disabled} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        autoCorrect={false} returnKeyType={onSubmit ? 'search' : 'done'} onSubmitEditing={onSubmit} />
      {suggestions.map(option => (
        <Pressable key={option} accessibilityRole="button" disabled={disabled}
          onPress={() => { onChange(option); setFocused(false); Keyboard.dismiss(); }}
          style={[styles.suggestion, workspace && styles.workspaceSuggestion]}>
          <Text style={{color: TEXT, fontSize: 12}}>{option}</Text>
        </Pressable>
      ))}
      {!!choices.length && <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{maxHeight: 128}}
        contentContainerStyle={{flexDirection: 'row', flexWrap: 'wrap', gap: 6}}>
        {choices.map(option => <Pressable key={option} accessibilityRole="button" accessibilityState={{selected: value === option, disabled}}
          disabled={disabled} onPress={() => { onChange(value === option ? '' : option); setFocused(false); Keyboard.dismiss(); }}
          style={{borderWidth: 1, borderColor: value === option ? ACCENT : LINE, borderRadius: 18, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: value === option ? themeColor('rgba(22,163,74,.12)', 'surface') : CARD}}>
          <Text style={{color: ACCENT, fontSize: 12, fontWeight: '600', flexShrink: 1}}>{option}</Text>
        </Pressable>)}
      </ScrollView>}
    </View>
  );
}



const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {ACCENT, CARD, CONTROL_LINE, JADE, LINE, MUTED, PANEL, TEXT, themeColor} = colors;

  const proStyles = StyleSheet.create({
  frame: {backgroundColor: PANEL, borderColor: LINE, borderWidth: 1, padding: 12, gap: 10},
  heading: {flexDirection: 'row', alignItems: 'center', gap: 8},
  title: {color: TEXT, fontSize: 15, fontWeight: '600'},
  divider: {borderTopWidth: 1, borderColor: LINE, paddingTop: 10},
  hint: {color: MUTED, fontSize: 13, lineHeight: 21},
  content: {padding: 14, paddingBottom: 36, gap: 12, width: '100%', maxWidth: 720, alignSelf: 'center'},
  button: {minHeight: 44, borderWidth: 1, borderColor: LINE, backgroundColor: CARD, paddingVertical: 7, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7},
  toolbarButton: {minWidth: 0, paddingHorizontal: 4},
  buttonText: {color: TEXT, fontSize: 13, fontWeight: '600', textAlign: 'center', flexShrink: 1},
  toolbarText: {fontSize: 12},
  primaryButton: {backgroundColor: colors.SELECTED},
  primaryText: {color: JADE},
  disabledButton: {opacity: 0.48},
  input: {minHeight: 44, borderRadius: 4, borderWidth: 1, borderColor: CONTROL_LINE, color: TEXT, backgroundColor: CARD, paddingHorizontal: 10, fontSize: 14},
  filterField: { flex: 1, minWidth: 0, gap: 6 },
  workspaceFilterField: { gap: 4 },
  workspaceFilterLabel: { color: MUTED, fontSize: 12, fontWeight: '500' },
  workspaceInput: { height: 44 },
  workspaceFocus: { borderColor: JADE },
  workspaceSuggestion: { minHeight: 44, justifyContent: 'center' },
  suggestion: { borderWidth: 1, borderColor: LINE, backgroundColor: CARD, padding: 10},
});

  const styles = proStyles;
  return {ACCENT, CARD, JADE, LINE, MUTED, PANEL, TEXT, proStyles, styles, themeColor};
});
export const getThemed_proStyles = (colors: ThemeColors) => getModuleTheme(colors).proStyles;
