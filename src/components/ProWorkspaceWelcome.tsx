import { createThemedStyles, useThemedStyles } from '@/theme';
import { ChartNoAxesCombined, ChevronRight, Compass, Search } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { TutorialPageGuide } from './Tutorial';

export type ProWorkspaceMode = 'direct' | 'discovery' | 'forecast';

type Props = {
  onSelect: (mode: ProWorkspaceMode) => void;
  onNewWorkspace: () => void;
  onResume?: () => void;
  onPlans?: () => void;
  onEditStrategy: () => void;
  strategy: string;
  credits?: number | 'unlimited';
  disabled: boolean;
  newWorkspaceDisabled: boolean;
  opening: boolean;
  consent?: ReactNode;
};

const tools = [
  { id: 'direct', Icon: Search, tr: 'Doğrudan Arama', en: 'Direct Search', descriptionTr: 'Ad, ülke veya takımla oyuncu bul ve profilini incele.', descriptionEn: 'Find players by name, country or club and inspect their profiles.' },
  { id: 'discovery', Icon: Compass, tr: 'Oyuncu Keşfi', en: 'Player Discovery', descriptionTr: 'Aradığın profile ve takımının ihtiyaçlarına uygun oyuncuları keşfet.', descriptionEn: 'Discover players who fit the profile your team needs.' },
  { id: 'forecast', Icon: ChartNoAxesCombined, tr: 'Maç Öngörüsü', en: 'Match Forecast', descriptionTr: 'Bir maç seç ve sonuç, skor ve gol olasılıklarını incele.', descriptionEn: 'Choose a fixture to explore outcome, score and goal probabilities.' },
] as const;

function WorkspaceButton({ label, testID, onPress, disabled = false, emphasis = false }: {
  label: string;
  testID: string;
  onPress: () => void;
  disabled?: boolean;
  emphasis?: boolean;
}) {
  const { styles } = useThemedStyles(getStyles);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [styles.button, (emphasis || pressed) && styles.selected, disabled && styles.disabled]}>
      <Text style={[styles.buttonText, emphasis && styles.accentText]}>{label}</Text>
    </Pressable>
  );
}

export default function ProWorkspaceWelcome({
  onSelect, onNewWorkspace, onResume, onPlans, onEditStrategy, strategy, credits, disabled,
  newWorkspaceDisabled, opening, consent,
}: Props) {
  const { styles, JADE, MUTED } = useThemedStyles(getStyles);
  const { t, i18n } = useTranslation();
  const tr = i18n.language.startsWith('tr');
  const hasStrategy = Boolean(strategy.trim());

  return (
    <View style={styles.page} testID="pro-workspace-home">
      <TutorialPageGuide page="proWelcome" />
      {consent}
      <View style={styles.panel}>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>{tr ? 'Araçlar' : 'Tools'}</Text>
        </View>
        {tools.map(tool => {
          const { Icon } = tool;
          const title = tr ? tool.tr : tool.en;
          const description = tr ? tool.descriptionTr : tool.descriptionEn;
          return (
            <Pressable key={tool.id} testID={`pro-home-tool-${tool.id}`} accessibilityRole="button"
              accessibilityLabel={title} accessibilityHint={description} accessibilityState={{ disabled }}
              disabled={disabled} onPress={() => onSelect(tool.id)}
              style={({ pressed }) => [styles.tool, styles.divider, pressed && styles.selected, disabled && styles.disabled]}>
              <View style={styles.toolIcon} accessible={false} importantForAccessibility="no-hide-descendants">
                <Icon size={21} strokeWidth={1.6} color={JADE} />
              </View>
              <View style={styles.identity}>
                <Text style={styles.toolTitle}>{title}</Text>
                <Text style={styles.caption}>{description}</Text>
              </View>
              <ChevronRight size={18} color={MUTED} />
            </Pressable>
          );
        })}
        {opening && (
          <View style={[styles.status, styles.divider]} accessibilityLiveRegion="polite">
            <ActivityIndicator size="small" color={JADE} />
            <Text style={styles.caption}>{tr ? 'Açılıyor…' : 'Opening…'}</Text>
          </View>
        )}
      </View>

      <View style={styles.panel}>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>{t('strategyTitle', 'Team Strategy')}</Text>
          <WorkspaceButton testID="pro-home-strategy" label={hasStrategy ? (tr ? 'Düzenle' : 'Edit') : (tr ? 'Belirle' : 'Set strategy')}
            onPress={onEditStrategy} disabled={disabled} />
        </View>
        <Text style={styles.strategyPreview} numberOfLines={2}>{hasStrategy ? strategy.trim()
          : (tr ? 'Oyuncu Keşfi’nde kullanmak için takımının oyun planını ekle.' : 'Add your team’s playing style to use in Player Discovery.')}</Text>
      </View>

      <View style={styles.panel}>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>{tr ? 'Çalışma Alanı' : 'Workspace'}</Text>
          {credits !== undefined && (
            <Text style={styles.credits}>{tr ? 'Pro Kredin' : 'Pro Credits'} · {credits === 'unlimited' ? (tr ? 'Sınırsız' : 'Unlimited') : credits}</Text>
          )}
        </View>
        <View style={styles.actions}>
          {onResume && <WorkspaceButton testID="pro-home-resume" label={tr ? 'Çalışmaya Devam Et' : 'Continue Workspace'} onPress={onResume} disabled={disabled} emphasis />}
          <WorkspaceButton testID="pro-home-new" label={tr ? 'Yeni Çalışma' : 'New Workspace'} onPress={onNewWorkspace} disabled={newWorkspaceDisabled} />
          {onPlans && <WorkspaceButton testID="pro-home-plans" label={tr ? 'Pro Planlarını İncele' : 'Explore Pro Plans'} onPress={onPlans} />}
        </View>
      </View>
    </View>
  );
}

const getStyles = createThemedStyles(({ CARD, JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT }) => ({
  JADE,
  MUTED,
  styles: StyleSheet.create({
    page: { width: '100%', maxWidth: 680, alignSelf: 'center', gap: 14 },
    panel: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    heading: { minHeight: 49, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, backgroundColor: RAIL },
    sectionTitle: { flexGrow: 1, color: TEXT, fontSize: 16, fontWeight: '600' },
    tool: { minHeight: 90, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 14, backgroundColor: CARD },
    toolIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    divider: { borderTopWidth: 1, borderTopColor: LINE },
    identity: { flex: 1, minWidth: 0, gap: 5 },
    toolTitle: { color: TEXT, fontSize: 16, fontWeight: '600' },
    caption: { color: MUTED, fontSize: 13, lineHeight: 19 },
    status: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
    strategyPreview: { borderTopWidth: 1, borderColor: LINE, paddingHorizontal: 14, paddingVertical: 13, color: MUTED, fontSize: 13, lineHeight: 19 },
    credits: { color: MUTED, fontSize: 12, fontWeight: '500', fontVariant: ['tabular-nums'] },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: LINE },
    button: { minHeight: 44, paddingHorizontal: 10, paddingVertical: 6, justifyContent: 'center', borderWidth: 1, borderColor: LINE, backgroundColor: CARD },
    buttonText: { color: TEXT, fontSize: 13, fontWeight: '600' },
    accentText: { color: JADE },
    selected: { backgroundColor: SELECTED },
    disabled: { opacity: 0.5 },
  }),
}));
