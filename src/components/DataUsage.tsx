import { X } from 'lucide-react-native';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';


function Bullet({ children }: { children: React.ReactNode }) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles} = themed;

  return (
    <Text style={styles.bulletRow}>
      <Text style={styles.bullet}>{'\u2022  '}</Text>
      <Text style={styles.text}>{children}</Text>
    </Text>
  );
}

export default function DataUsage() {
  const themed = useThemedStyles(getModuleTheme);
  const {styles} = themed;

  const { t } = useTranslation();

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.content}
      style={styles.scroll}
    >
      <Text style={styles.summaryBox}>
        {t(
          'dataUsageAiSummary',
          'When you use AI features, your chat messages, strategy inputs, and search queries are sent to OpenAI to generate responses.'
        )}
      </Text>

      <Text style={styles.sectionTitle}>{t('dataUsageSection2Title')}</Text>
      <Text style={styles.text}>{t('dataUsageSection2Intro')}</Text>
      <Bullet>{t('dataUsageSection2Item1')}</Bullet>
      <Bullet>{t('dataUsageSection2Item2')}</Bullet>
      <Bullet>{t('dataUsageSection2Item3')}</Bullet>

      <Text style={styles.sectionTitle}>{t('dataUsageSection3Title')}</Text>
      <Text style={styles.text}>{t('dataUsageSection3Body')}</Text>

      <Text style={styles.sectionTitle}>{t('dataUsageAiSectionTitle')}</Text>
      <Text style={styles.text}>{t('dataUsageAiSectionIntro')}</Text>
      <Bullet>{t('dataUsageAiSectionItem1')}</Bullet>
      <Bullet>{t('dataUsageAiSectionItem3')}</Bullet>
      <Bullet>{t('dataUsageAiSectionItem4')}</Bullet>

      <Text style={styles.sectionTitle}>{t('dataUsageBackendSectionTitle')}</Text>
      <Text style={styles.text}>{t('dataUsageBackendSectionIntro')}</Text>
      <Bullet>{t('dataUsageBackendSectionItem1')}</Bullet>

      <Text style={styles.sectionTitle}>{t('dataUsageDatabaseSectionTitle')}</Text>
      <Text style={styles.text}>{t('dataUsageDatabaseSectionIntro')}</Text>
      <Bullet>{t('dataUsageDatabaseSectionItem1')}</Bullet>
      <Bullet>{t('dataUsageDatabaseSectionItem2')}</Bullet>
    </ScrollView>
  );
}


export function DataUsageDialog({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { styles, MUTED } = useThemedStyles(getModuleTheme);
  const { t } = useTranslation();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View testID="data-usage-dialog" style={styles.dialog} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>{t('dataUsageTitle', 'Data Usage')}</Text>
            <Pressable testID="data-usage-close" accessibilityRole="button" accessibilityLabel={t('close', 'Close')}
              onPress={onClose} style={styles.close}>
              <X size={19} color={MUTED} />
            </Pressable>
          </View>
          <View style={styles.body}><DataUsage /></View>
        </View>
      </View>
    </Modal>
  );
}

const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const { LINE, MUTED, PANEL, RAIL, SELECTED, TEXT } = colors;

  const styles = StyleSheet.create({
  backdrop: { flex: 1, padding: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,.55)' },
  dialog: { width: '100%', maxWidth: 560, maxHeight: '85%', flexShrink: 1, backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingLeft: 14, backgroundColor: RAIL, borderBottomWidth: 1, borderColor: LINE },
  title: { flex: 1, color: TEXT, fontSize: 16, fontWeight: '600' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { flexShrink: 1, padding: 14 },
  summaryBox: {
    color: TEXT,
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '700',
    marginBottom: 12,
    padding: 12,
    backgroundColor: SELECTED,
  },
  scroll: {
    width: '100%',
  },
  content: {
    paddingBottom: 8,
  },
  sectionTitle: {
    color: TEXT,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 8,
  },
  text: {
    color: MUTED,
    fontSize: 14,
    lineHeight: 21,
  },
  bulletRow: {
    marginTop: 8,
    color: MUTED,
    fontSize: 14,
    lineHeight: 21,
  },
  bullet: {
    color: TEXT,
  },
});
  return { MUTED, styles };
});
