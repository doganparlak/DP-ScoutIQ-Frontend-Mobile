import { createThemedStyles, useThemedStyles } from '@/theme';
import { ChevronDown } from 'lucide-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';

type Props = React.PropsWithChildren<{
  title?: string;
  active: boolean;
  clearDisabled?: boolean;
  onClear: () => void;
  advanced?: React.ReactNode;
  advancedTestID?: string;
  advancedCount?: number;
  footer?: React.ReactNode;
}>;

export default function PortfolioFilters({ title, active, clearDisabled = false, onClear, advanced, advancedTestID = "portfolio-advanced-filters", advancedCount = 0, footer, children }: Props) {
  const [advancedOpen, setAdvancedOpen] = React.useState(false);
  const { t } = useTranslation();
  const { styles, JADE, MUTED } = useThemedStyles(getStyles);
  const highlightAdvanced = advancedOpen || advancedCount > 0;

  return (
    <View style={styles.panel}>
      <View style={styles.toolbar}>
        <Text accessibilityRole="header" style={styles.title}>{title ?? t('portfolioFilters')}</Text>
        {advanced && (
          <Pressable
            testID={advancedTestID}
            accessibilityRole="button"
            accessibilityState={{ expanded: advancedOpen }}
            style={({ pressed }) => [styles.toggle, (highlightAdvanced || pressed) && styles.selected]}
            onPress={() => {
              if (advancedOpen) Keyboard.dismiss();
              setAdvancedOpen(!advancedOpen);
            }}
          >
            <Text style={styles.toggleLabel}>
              {t('portfolioAdvancedFilters')}{advancedCount > 0 ? ` (${advancedCount})` : ''}
            </Text>
            <ChevronDown size={14} color={highlightAdvanced ? JADE : MUTED} style={advancedOpen && styles.chevronUp} />
          </Pressable>
        )}
      </View>
      <View style={styles.fields}>{children}</View>
      {advanced && advancedOpen && <View style={styles.advancedFields}>{advanced}</View>}
      {(active || footer) && (
        <View style={styles.footer}>
          {active && (
            <Pressable
              testID="portfolio-clear-filters"
              accessibilityRole="button"
              accessibilityLabel={t('portfolioClearFilters')}
              disabled={clearDisabled}
              style={[styles.clear, clearDisabled && styles.disabled]}
              onPress={onClear}
            >
              <Text style={styles.clearLabel}>{t('portfolioClear')}</Text>
            </Pressable>
          )}
          {footer && <View style={styles.footerContent}>{footer}</View>}
        </View>
      )}
    </View>
  );
}

const getStyles = createThemedStyles(({ JADE, LINE, MUTED, PANEL, SELECTED, TEXT }) => ({
  JADE,
  MUTED,
  styles: StyleSheet.create({
    panel: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    toolbar: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 4, minHeight: 44, paddingHorizontal: 12 },
    title: { flexGrow: 1, color: TEXT, fontSize: 15, fontWeight: '600', paddingVertical: 8 },
    clear: { justifyContent: 'center', minHeight: 44, paddingHorizontal: 8 },
    disabled: { opacity: 0.5 },
    clearLabel: { color: MUTED, fontSize: 13, fontWeight: '600' },
    fields: { gap: 10, paddingHorizontal: 12, paddingBottom: 12 },
    toggle: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 8 },
    toggleLabel: { flexShrink: 1, color: JADE, fontSize: 13, fontWeight: '600' },
    selected: { backgroundColor: SELECTED },
    chevronUp: { transform: [{ rotate: '180deg' }] },
    footer: { flexDirection: 'row', alignItems: 'flex-start', padding: 8, borderTopWidth: 1, borderTopColor: LINE, gap: 8 },
    footerContent: { flex: 1, minWidth: 0, gap: 8 },
    advancedFields: { gap: 10, padding: 12, borderTopWidth: 1, borderTopColor: LINE },
  }),
}));
