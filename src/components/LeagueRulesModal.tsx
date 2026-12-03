import { createThemedStyles, useThemedStyles } from '@/theme';
import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

export default function LeagueRulesModal({ visible, onClose, lines }: {
  visible: boolean;
  onClose: () => void;
  lines: string[];
}) {
  const { s, MUTED } = useThemedStyles(theme);
  const { height } = useWindowDimensions();
  const { i18n } = useTranslation();
  const tr = i18n.language.startsWith('tr');
  return (
    <Modal visible={visible} transparent animationType={Platform.OS === 'ios' ? 'none' : 'fade'} onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={[s.modal, { maxHeight: height * 0.86 }]} accessibilityViewIsModal testID="league-rules-dialog">
          <View style={s.header}>
            <Text accessibilityRole="header" style={s.title}>{tr ? 'Nasıl Puanlanır?' : 'How Scoring Works'}</Text>
            <Pressable testID="league-rules-close" accessibilityRole="button" accessibilityLabel={tr ? 'Kapat' : 'Close'}
              style={s.close} onPress={onClose}><X size={20} color={MUTED} /></Pressable>
          </View>
          <ScrollView style={s.scroller} contentContainerStyle={s.content}>
            {lines.map((line, index) => (
              <View key={line} style={s.row}>
                <Text style={s.number}>{index + 1}</Text><Text style={s.rule}>{line}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const theme = createThemedStyles(({ JADE, LINE, MUTED, PANEL, RAIL, TEXT }) => ({
  MUTED,
  s: StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,.64)', padding: 14, justifyContent: 'center' },
    modal: { width: '100%', maxWidth: 560, alignSelf: 'center', borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12, gap: 8, borderBottomWidth: 1, borderBottomColor: LINE, backgroundColor: RAIL },
    title: { flex: 1, color: TEXT, fontSize: 17, fontWeight: '600' },
    close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    scroller: { flexGrow: 0 },
    content: { gap: 12, padding: 12 },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    number: { minWidth: 18, color: JADE, fontSize: 12, fontWeight: '600', paddingTop: 3 },
    rule: { flex: 1, color: TEXT, fontSize: 13, lineHeight: 21 },
  }),
}));
