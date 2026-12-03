import { createThemedStyles, useThemedStyles } from '@/theme';
import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

type Period = 'weekly' | 'allTime';
type Sort = 'total' | 'average';

type Props = {
  testID: string;
  visible: boolean;
  tr: boolean;
  week?: string;
  note: string;
  period: Period;
  sort: Sort;
  onPeriod: (period: Period) => void;
  onSort: (sort: Sort) => void;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
};

export default function LeagueRankingDialog({
  testID, visible, tr, week, note, period, sort, onPeriod, onSort, onClose, children, footer,
}: Props) {
  const { s, MUTED } = useThemedStyles(getStyles);
  const { height } = useWindowDimensions();
  return (
    <Modal visible={visible} transparent animationType={Platform.OS === 'ios' ? 'none' : 'fade'} onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={[s.modal, { height: Math.min(height * 0.86, 740) }]} accessibilityViewIsModal testID={testID}>
          <View style={s.header}>
            <View style={s.heading}>
              <Text accessibilityRole="header" style={s.title}>{tr ? 'Sıralamalar' : 'Rankings'}</Text>
              {period === 'weekly' && !!week && <Text style={s.caption}>{week}</Text>}
            </View>
            <Pressable testID={`${testID}-close`} accessibilityRole="button" accessibilityLabel={tr ? 'Kapat' : 'Close'}
              onPress={onClose} style={s.close}><X size={20} color={MUTED} /></Pressable>
          </View>
          <View style={s.controls}>
            <RankTabs id={`${testID}-period`} value={period} onChange={onPeriod}
              options={[{ key: 'weekly', label: tr ? 'Haftalık' : 'Weekly' }, { key: 'allTime', label: tr ? 'Tüm Zamanlar' : 'All Time' }]} />
            {period === 'allTime' && <RankTabs id={`${testID}-sort`} value={sort} onChange={onSort}
              options={[{ key: 'total', label: tr ? 'Toplam Puan' : 'Total Points' }, { key: 'average', label: tr ? 'Haftalık Ortalama' : 'Weekly Average' }]} />}
            <Text style={s.caption}>{note}</Text>
          </View>
          <ScrollView key={period} style={s.list} contentContainerStyle={s.results}>{children}</ScrollView>
          {!!footer && <View style={s.footer}>{footer}</View>}
        </View>
      </View>
    </Modal>
  );
}

function RankTabs<T extends string>({ id, value, onChange, options }: {
  id: string; value: T; onChange: (value: T) => void; options: { key: T; label: string }[];
}) {
  const { s } = useThemedStyles(getStyles);
  return (
    <View style={s.tabs} accessibilityRole="tablist">
      {options.map(option => (
        <Pressable key={option.key} testID={`${id}-${option.key}`} accessibilityRole="tab"
          accessibilityState={{ selected: value === option.key }} onPress={() => onChange(option.key)}
          style={[s.tab, value === option.key && s.selected]}>
          <Text style={[s.tabText, value === option.key && s.selectedText]}>{option.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const getStyles = createThemedStyles(({ CARD, JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT }) => ({
  MUTED,
  s: StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,.64)', justifyContent: 'center', padding: 14 },
    modal: { width: '100%', maxWidth: 560, alignSelf: 'center', backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
    header: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: RAIL, borderBottomWidth: 1, borderColor: LINE, paddingLeft: 12 },
    heading: { flex: 1, minWidth: 0, paddingVertical: 8 },
    title: { color: TEXT, fontSize: 17, fontWeight: '600' },
    close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    controls: { gap: 8, padding: 10, borderBottomWidth: 1, borderColor: LINE },
    tabs: { flexDirection: 'row', gap: 6 },
    tab: { flex: 1, minWidth: 0, minHeight: 44, padding: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: CARD, borderWidth: 1, borderColor: LINE },
    tabText: { color: MUTED, fontSize: 12, textAlign: 'center', fontWeight: '600' },
    selected: { backgroundColor: SELECTED },
    selectedText: { color: JADE },
    caption: { color: MUTED, fontSize: 12, lineHeight: 18 },
    list: { flex: 1, minHeight: 0 },
    results: { padding: 10, gap: 5 },
    footer: { padding: 10, borderTopWidth: 1, borderColor: LINE },
  }),
}));
