import { createThemedStyles, useThemedStyles } from '@/theme';
import { X } from 'lucide-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function PortfolioCardModal({ title, visible = true, onClose, children }: React.PropsWithChildren<{
  title: string;
  visible?: boolean;
  onClose: () => void;
}>) {
  const { styles, MUTED } = useThemedStyles(getStyles);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, {
        paddingTop: Math.max(16, insets.top),
        paddingBottom: Math.max(16, insets.bottom),
      }]}>
        <View style={styles.panel} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            <Pressable testID="portfolio-detail-close" accessibilityRole="button" accessibilityLabel={t('close', 'Close')}
              onPress={onClose} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
              <X size={20} color={MUTED} />
            </Pressable>
          </View>
          <ScrollView bounces={false} contentContainerStyle={styles.content}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const getStyles = createThemedStyles(({ LINE, MUTED, PANEL, RAIL, SELECTED, TEXT }) => ({
  MUTED,
  styles: StyleSheet.create({
    backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, backgroundColor: 'rgba(0,0,0,0.6)' },
    panel: { width: '100%', maxWidth: 560, maxHeight: '100%', flexShrink: 1, backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
    header: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingLeft: 16, backgroundColor: RAIL, borderBottomWidth: 1, borderBottomColor: LINE },
    title: { flex: 1, color: TEXT, fontSize: 17, fontWeight: '600', paddingVertical: 8 },
    close: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
    pressed: { backgroundColor: SELECTED },
    content: { padding: 14 },
  }),
}));
