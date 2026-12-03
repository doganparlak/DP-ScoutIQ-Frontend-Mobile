import { DataUsageDialog } from '@/components/DataUsage';
import {createThemedStyles, useThemedStyles, type ThemeColors} from '@/theme';
import {ShieldCheck} from 'lucide-react-native';
import React from 'react';
import {useTranslation} from 'react-i18next';
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';

export default function ProAIConsentCard({saving, onAccept, workspace = false}: {
  saving: boolean; onAccept: () => void; workspace?: boolean;
}) {
  const {styles, ACCENT, JADE} = useThemedStyles(getModuleTheme);
  const accent = workspace ? JADE : ACCENT;
  const {t} = useTranslation();
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  return <>
    <View style={[styles.card, workspace && styles.workspaceCard]}>
      <View style={styles.heading}>
        {!workspace && <ShieldCheck size={20} color={accent} />}
        <Text style={styles.title}>{t('proAIConsentTitle')}</Text>
      </View>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={t('proAIConsentTitle')}
        accessibilityState={{checked: false, disabled: saving, busy: saving}}
        disabled={saving} onPress={onAccept} style={styles.row}>
        <View style={[styles.checkbox, workspace && styles.workspaceCheckbox]}>
          {saving ? <ActivityIndicator size="small" color={accent}/>
            : null}
        </View>
        <Text style={styles.body}>{t('proAIConsentBody')}</Text>
      </Pressable>
      <Pressable testID="pro-data-usage" accessibilityRole="link" onPress={() => setDetailsOpen(true)} style={styles.details}>
        <Text style={[styles.link, workspace && { color: accent }]}>{t('dataUsageTitle')}</Text>
      </Pressable>
    </View>
    <DataUsageDialog visible={detailsOpen} onClose={() => setDetailsOpen(false)} />
  </>;
}

const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {ACCENT, CARD, JADE, PANEL, TEXT, MUTED, LINE} = colors;
  return {ACCENT, JADE, styles: StyleSheet.create({
    card: {borderWidth: 1, borderColor: LINE, backgroundColor: CARD, borderRadius: 16, padding: 16, gap: 12},
    workspaceCard: { borderRadius: 0, backgroundColor: PANEL },
    workspaceCheckbox: { borderRadius: 2, borderColor: JADE },
    heading: {flexDirection: 'row', alignItems: 'center', gap: 9},
    title: {flex: 1, minWidth: 0, color: TEXT, fontSize: 14, lineHeight: 21, fontWeight: '800'},
    row: {flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 44},
    checkbox: {width: 26, height: 26, borderWidth: 1.5, borderColor: ACCENT, borderRadius: 7, alignItems: 'center', justifyContent: 'center'},
    body: {flex: 1, minWidth: 0, color: MUTED, fontSize: 13, lineHeight: 21},
    details: {alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 4, marginLeft: 34},
    link: {color: ACCENT, fontSize: 13, fontWeight: '700', textDecorationLine: 'underline'},

  })};
});
