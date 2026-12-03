import { PLAYER_ROLE_GRID_ORDER } from '@/services/api';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { ChevronDown,X } from 'lucide-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard,Modal,Pressable,ScrollView,StyleSheet,Text,View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';


const ROLE_ROWS = Array.from({ length: PLAYER_ROLE_GRID_ORDER.length / 3 }, (_, row) =>
  PLAYER_ROLE_GRID_ORDER.slice(row * 3, row * 3 + 3),
);

export default function PortfolioRoleFilter({ value, onChange, open:controlledOpen, onOpenChange, onDone, description, minSelections=0, hideField=false, single=false }: {
  value: string[];
  onChange: (roles: string[]) => void;
  open?:boolean;
  onOpenChange?:(open:boolean)=>void;
  onDone?:()=>void;
  hideField?:boolean;
  description?:string;
  minSelections?:number;
  single?: boolean;
}) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, ACCENT, MUTED, TEXT, DANGER} = themed;

  const { t, i18n } = useTranslation();
  const tr = i18n.language.startsWith('tr');
  const [localOpen,setLocalOpen]=React.useState(false);
  const open=controlledOpen??localOpen;
  const [validationAttempted,setValidationAttempted]=React.useState(false);
  React.useEffect(()=>{if(open)setValidationAttempted(false);},[open]);
  const selectionInvalid=value.length<minSelections;
  const setOpen=(value:boolean)=>{setLocalOpen(value);onOpenChange?.(value);};
  const label = tr ? 'Roller' : 'Roles';
  const selectedLabel = ROLE_ROWS.flat().filter(role => value.includes(role)).join(', ') || t('contractAll', 'All');
  const close = () => setOpen(false);

  return <View style={styles.field}>
    {!hideField && <><Text style={styles.label}>{label}</Text>
    <Pressable testID="portfolio-roles" accessibilityRole="button" accessibilityLabel={`${label}: ${selectedLabel}`} accessibilityState={{ expanded: open }} onPress={() => { Keyboard.dismiss(); setOpen(true); }} style={styles.input}>
      <Text numberOfLines={1} style={[styles.value, { flex: 1 }, value.length > 0 && { color: ACCENT }]}>{selectedLabel}</Text>
      <ChevronDown size={16} color={MUTED} />
    </Pressable></>}
    <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
      <SafeAreaView style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel={t('close', 'Close')} />
        <View style={styles.modal} accessibilityViewIsModal>
          <View style={styles.heading}>
            <Text style={styles.title}>{label}</Text>
            <Pressable testID="portfolio-roles-close" onPress={close} accessibilityRole="button" accessibilityLabel={t('close', 'Close')} style={styles.close}><X size={22} color={TEXT} /></Pressable>
          </View>
          {!!description && <Text style={{color:MUTED,fontSize:12,lineHeight:18}}>{description}</Text>}
          <ScrollView contentContainerStyle={styles.grid} bounces={false}>
            {ROLE_ROWS.map((row, index) => <View key={index} style={styles.row}>
              {row.map(role => <Pressable key={role} testID={`portfolio-role-${role}`} accessibilityRole={single ? 'radio' : 'checkbox'} accessibilityLabel={role} accessibilityState={single ? { selected: value.includes(role) } : { checked: value.includes(role) }} onPress={() => {
                if (single) { onChange([role]); close(); return; }
                onChange(value.includes(role) ? value.filter(item => item !== role) : [...value, role]);
              }} style={({ pressed }) => [styles.role, value.includes(role) && styles.selected, pressed && { opacity: 0.75 }]}>
                <Text style={[styles.roleText, value.includes(role) && { color: ACCENT }]}>{role}</Text>
              </Pressable>)}
            </View>)}
          </ScrollView>
          {validationAttempted && selectionInvalid && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{color:DANGER,fontSize:12,lineHeight:18}}>{tr?'En az bir rol seçmelisin.':'Select at least one role.'}</Text>}
          <View style={styles.row}>
            <Pressable testID="portfolio-roles-clear" onPress={() => { onChange([]); if (single) close(); }} accessibilityRole="button" style={styles.action}><Text style={styles.value}>{tr ? 'Seçimi Temizle' : 'Clear Selection'}</Text></Pressable>
            <Pressable testID="portfolio-roles-done" onPress={()=>{if(selectionInvalid){setValidationAttempted(true);return;}close();onDone?.();}} accessibilityRole="button" style={[styles.action, styles.selected]}><Text style={[styles.value, { color: ACCENT }]}>{tr ? 'Tamam' : 'Done'}</Text></Pressable>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  </View>;
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {JADE: ACCENT, CARD, CONTROL_LINE, LINE, MUTED, PANEL, SELECTED, TEXT, DANGER, themeColor} = colors;

  const styles = StyleSheet.create({
  field: { gap: 4 }, label: { color: MUTED, fontSize: 12, fontWeight: '500' },
  input: { minHeight: 44, borderRadius: 4, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: CONTROL_LINE, backgroundColor: CARD, paddingHorizontal: 12, paddingVertical: 10 },
  value: { flexShrink: 1, color: TEXT, fontSize: 14, fontWeight: '500' },
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 18, backgroundColor: themeColor('rgba(0,0,0,0.7)', 'surface') },
  modal: { width: '100%', maxWidth: 420, maxHeight: '90%', padding: 18, gap: 16, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8 }, title: { flex: 1, color: TEXT, fontWeight: '800', fontSize: 18 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  grid: { gap: 10 }, row: { flexDirection: 'row', gap: 10 },
  role: { flex: 1, minWidth: 0, minHeight: 52, padding: 10, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: LINE, backgroundColor: CARD },
  roleText: { color: MUTED, fontWeight: '800', fontSize: 15 },
  selected: { borderColor: ACCENT, backgroundColor: SELECTED },
  action: { flex: 1, minHeight: 44, padding: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: LINE },
});
  return {ACCENT, CARD, LINE, MUTED, PANEL, TEXT, DANGER, styles, themeColor};
});
