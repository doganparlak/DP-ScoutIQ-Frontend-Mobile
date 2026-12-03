import { createThemedStyles, useThemedStyles } from '@/theme';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { ProButton } from './ProWorkspaceControls';

export default function ChatAccessModal({ visible, tutorial, onClose, onAction }: {
  visible: boolean; tutorial: boolean; onClose: () => void; onAction: () => void;
}) {
  const styles = useThemedStyles(getStyles);
  const { t, i18n } = useTranslation();
  const tr = i18n.language.startsWith('tr');
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.prompt} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={styles.title}>
            {tutorial ? (tr ? 'ScoutWise Pro’yu keşfet' : 'Explore ScoutWise Pro') : (tr ? 'Pro ile devam et' : 'Continue with Pro')}
          </Text>
          <Text style={styles.body}>{tutorial
            ? (tr ? 'Bu ekran eğitim önizlemesidir. Pro deneme hakkın kullanılmaz. Free ve Plus hesapları ScoutWise Pro analizlerini bir defaya mahsus 5 deneme hakkıyla deneyebilir.' : 'This is a tutorial preview. It uses no Pro trial credits. Free and Plus accounts can try ScoutWise Pro analyses with a one-time allowance of 5 trial credits.')
            : (tr ? 'Yeni analizler oluşturmak için Pro’ya geç.' : 'Upgrade to Pro to generate new analyses.')}</Text>
          <View style={styles.actions}>
            <View style={styles.action}><ProButton toolbar label={t('notNow', 'Not now')} onPress={onClose} /></View>
            <View style={styles.action}><ProButton toolbar primary label={tutorial ? (tr ? 'Eğitimi tamamla' : 'Finish tutorial') : t('managePlan', 'Manage plan')} onPress={onAction} /></View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const getStyles = createThemedStyles(({ LINE, MUTED, PANEL, TEXT }) => StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.62)' },
  prompt: { width: '100%', maxWidth: 460, backgroundColor: PANEL, borderWidth: 1, borderColor: LINE, padding: 16, gap: 14 },
  title: { color: TEXT, fontSize: 17, lineHeight: 23, fontWeight: '600' },
  body: { color: MUTED, fontSize: 14, lineHeight: 21 },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1 },
}));
