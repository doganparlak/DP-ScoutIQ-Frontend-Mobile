import type { useReportReward } from '@/ads/useReportReward';
import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ActionSpinner from './ActionSpinner';
import ReportRewardProvider from './ReportRewardProvider';

type ReportSection = { id: number; key: string; tr: string; en: string; fill?: boolean };

export default function MatchReportWorkspace({
  visible = true, name, tr, sections, page, onSelect, onClose, identity, renderSection, reward, onOpenPlans,
}: {
  visible?: boolean;
  name: string;
  tr: boolean;
  sections: ReportSection[];
  page: number;
  onSelect: (id: number) => void;
  onClose: () => void;
  onOpenPlans: () => void;
  reward: ReturnType<typeof useReportReward>;
  identity: ReactNode;
  renderSection: (id: number) => ReactNode;
}) {
  const { styles, MUTED } = useThemedStyles(getWorkspaceTheme);
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const [tabWidth, setTabWidth] = useState(0);
  const pager = useRef<FlatList<ReportSection>>(null);
  const tabs = useRef<ScrollView>(null);
  const tabOffsets = useRef<Partial<Record<number, { x: number; width: number }>>>({});
  const locale = tr ? 'tr' : 'en';
  const section = sections[page];

  useEffect(() => {
    const tab = tabOffsets.current[section.id];
    if (visible && tab && tabWidth) tabs.current?.scrollTo({ x: Math.max(0, tab.x + (tab.width - tabWidth) / 2), animated: true });
  }, [visible, section.id, sections, tabWidth, locale]);

  const go = (index: number) => {
    const next = Math.max(0, Math.min(sections.length - 1, index));
    onSelect(sections[next].id);
    if (width) pager.current?.scrollToOffset({ offset: width * next, animated: false });
  };

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <ReportRewardProvider reward={reward} onOpenPlans={onOpenPlans}>
        <View style={[styles.backdrop, { paddingTop: Math.max(8, insets.top), paddingBottom: Math.max(8, insets.bottom) }]}>
          <View style={styles.report} testID={name} accessibilityViewIsModal>
            <View style={styles.header}>
              {identity}
              <Pressable testID={`${name}-close`} onPress={onClose} accessibilityRole="button"
                accessibilityLabel={tr ? 'Kapat' : 'Close'} style={({ pressed }) => [styles.nav, pressed && styles.pressed]}>
                <X size={21} color={MUTED} />
              </Pressable>
            </View>
            <View style={styles.tabRail} onLayout={event => setTabWidth(event.nativeEvent.layout.width)}>
              <ScrollView horizontal ref={tabs} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} accessibilityRole="tablist">
                {sections.map((item, index) => (
                  <Pressable key={item.id} testID={`${name}-tab-${item.key}`} accessibilityRole="tab"
                    accessibilityState={{ selected: index === page }} onPress={() => go(index)}
                    onLayout={event => { tabOffsets.current[item.id] = event.nativeEvent.layout; }}
                    style={({ pressed }) => [styles.tab, index === page && styles.selectedTab, pressed && styles.pressed]}>
                    <Text style={[styles.tabLabel, index === page && styles.selectedLabel]}>{item[locale]}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
            <View style={styles.pager} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
              {width > 0 && (
                <FlatList key={`${width}:${sections.map(item => item.id).join(',')}`} ref={pager} horizontal pagingEnabled data={sections}
                  keyExtractor={item => item.key} initialScrollIndex={page} showsHorizontalScrollIndicator={false}
                  getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
                  onMomentumScrollEnd={event => {
                    const index = Math.max(0, Math.min(sections.length - 1, Math.round(event.nativeEvent.contentOffset.x / width)));
                    onSelect(sections[index].id);
                  }}
                  renderItem={({ item, index }) => (
                    <ScrollView testID={`${name}-page-${item.key}`} style={{ width }}
                      contentContainerStyle={[styles.content, item.fill && styles.fillPage]}
                      accessibilityElementsHidden={index !== page}
                      importantForAccessibility={index === page ? 'auto' : 'no-hide-descendants'}>
                      {renderSection(item.id)}
                    </ScrollView>
                  )}
                />
              )}
            </View>
            <View style={styles.footer}>
              <Pressable testID={`${name}-prev`} accessibilityRole="button" disabled={page === 0} onPress={() => go(page - 1)}
                accessibilityLabel={tr ? 'Önceki bölüm' : 'Previous section'} style={[styles.nav, page === 0 && styles.disabled]}>
                <ChevronLeft size={19} color={MUTED} />
              </Pressable>
              <Text style={styles.footerLabel} numberOfLines={1}>{section[locale]}</Text>
              <Pressable testID={`${name}-next`} accessibilityRole="button" disabled={page === sections.length - 1} onPress={() => go(page + 1)}
                accessibilityLabel={tr ? 'Sonraki bölüm' : 'Next section'} style={[styles.nav, page === sections.length - 1 && styles.disabled]}>
                <ChevronRight size={19} color={MUTED} />
              </Pressable>
            </View>
          </View>
        </View>
      </ReportRewardProvider>
    </Modal>
  );
}

export function MatchReportStatus({ message, retryLabel, onRetry }: { message: string; retryLabel?: string; onRetry?: () => void }) {
  const { JADE, styles } = useThemedStyles(getStatusTheme);
  return (
    <View style={styles.statusPanel}>
      {!onRetry && <ActionSpinner size={28} color={JADE} />}
      <Text style={styles.status}>{message}</Text>
      {onRetry && <Pressable accessibilityRole="button" style={styles.retry} onPress={onRetry}>
        <Text style={styles.retryLabel}>{retryLabel}</Text>
      </Pressable>}
    </View>
  );
}

const getWorkspaceTheme = createThemedStyles(({ BG, JADE, LINE, MUTED, RAIL, SELECTED }: ThemeColors) => ({
  MUTED,
  styles: StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,.60)', alignItems: 'center', paddingHorizontal: 8 },
    report: { flex: 1, minHeight: 0, width: '100%', maxWidth: 680, backgroundColor: BG, borderWidth: 1, borderColor: LINE },
    header: { minHeight: 62, paddingLeft: 12, paddingRight: 4, paddingVertical: 8, flexDirection: 'row',
      alignItems: 'center', gap: 8, borderBottomWidth: 1, borderColor: LINE, backgroundColor: RAIL },
    nav: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    pressed: { opacity: 0.75 },
    disabled: { opacity: 0.35 },
    tabRail: { backgroundColor: RAIL, borderBottomWidth: 1, borderColor: LINE },
    tabs: { paddingHorizontal: 8, alignItems: 'stretch' },
    tab: { justifyContent: 'center', minHeight: 46, paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 2, borderColor: 'transparent' },
    selectedTab: { borderColor: JADE, backgroundColor: SELECTED },
    tabLabel: { color: MUTED, fontSize: 12, fontWeight: '600' },
    selectedLabel: { color: JADE },
    pager: { flex: 1, minHeight: 0 },
    content: { padding: 12, paddingBottom: 16 },
    fillPage: { flexGrow: 1 },
    footer: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4,
      borderTopWidth: 1, borderColor: LINE, backgroundColor: RAIL },
    footerLabel: { flex: 1, color: MUTED, fontSize: 12, textAlign: 'center' },
  }),
}));

const getStatusTheme = createThemedStyles(({ JADE, LINE, PANEL, SELECTED, TEXT }: ThemeColors) => ({
  JADE,
  styles: StyleSheet.create({
    statusPanel: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL, alignItems: 'center', padding: 24, gap: 12 },
    status: { color: TEXT, fontSize: 13, lineHeight: 19, textAlign: 'center' },
    retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderWidth: 1, borderColor: JADE, backgroundColor: SELECTED },
    retryLabel: { color: JADE, fontSize: 13, fontWeight: '600' },
  }),
}));
