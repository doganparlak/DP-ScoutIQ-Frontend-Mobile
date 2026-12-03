import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';

import { getMatchupSources,type MatchupSource } from "@/services/api";
import { X } from 'lucide-react-native';
import React from "react";
import { useTranslation } from "react-i18next";
import {
ActivityIndicator,
Modal,
Pressable,
ScrollView,
StyleSheet,
Text,
View,
} from "react-native";
import type { SearchResultRow } from "./CandidatePlayers";


type Props = {
  hideModeSwitch?: boolean;
  rows: (SearchResultRow | null)[];
  mode: 2 | 3 | 4;
  onMode: (mode: 2 | 3 | 4) => void;
  custom: boolean;
  onCustom: (value: boolean) => void;
  sources: Record<string, string[]>;
  onSources: (value: Record<string, string[]>) => void;
  onSourceOptions?: (value: Record<string, MatchupSource[]>) => void;
};
export default function MatchupWorkspaceControls({
  hideModeSwitch = false,
  rows,
  mode,
  onMode,
  custom,
  onCustom,
  sources,
  onSources,
  onSourceOptions,
}: Props) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, ACCENT, MUTED, DANGER} = themed;

  const { i18n } = useTranslation();
  const tr = i18n.language.startsWith("tr");
  const [open, setOpen] = React.useState(false);
  const [options, setOptions] = React.useState<Record<string, MatchupSource[]>>(
    {},
  );
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [retry, setRetry] = React.useState(0);
  const players = rows
    .slice(0, mode)
    .filter(
      (row): row is SearchResultRow =>
        !!row && (!row.player.entityType || row.player.entityType === "player"),
    );
  const ids = players.map((row) => row.id).join("|");
  React.useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError("");
    Promise.all(
      players.map(
        async (row) => [row.id, await getMatchupSources(row.id, row.player.meta?.sportmonksId)] as const,
      ),
    )
      .then((entries) => {
        if (active) {
          const next = Object.fromEntries(entries);
          setOptions(next);
          onSourceOptions?.(next);
        }
      })
      .catch((e) => {
        if (active) setError(String(e.message || e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ids, open, retry, onSourceOptions]);
  const update = (id: string, selected: string[]) =>
    onSources({ ...sources, [id]: selected });
  return (
    <>
      <View style={styles.panel}>
        <Text accessibilityRole="header" style={styles.title}>{tr ? 'Karşılaştırma Görünümü' : 'Comparison View'}</Text>
        {!hideModeSwitch && (
        <View style={styles.switchRow}>
          {([2, 3, 4] as const).map((value) => (
            <Pressable
              key={value}
              testID={`workspace-matchup-mode-${value}`}
              accessibilityRole="button"
              accessibilityState={{ selected: mode === value }}
              onPress={() => onMode(value)}
              style={[styles.option, mode === value && styles.active]}
            >
              <Text style={[styles.text, mode === value && styles.activeText]}>
                {tr
                  ? `${value}’${value === 2 ? "li" : "lü"} Eşleşme`
                  : `${value}-way Matchup`}
              </Text>
            </Pressable>
          ))}
        </View>
        )}
        <View style={styles.switchRow}>
          {[false, true].map((value) => (
            <Pressable
              key={String(value)}
              testID={value ? "matchup-customize" : "matchup-scoutwise-view"}
              accessibilityRole="button"
              accessibilityState={{ selected: custom === value }}
              onPress={() => onCustom(value)}
              style={[styles.option, custom === value && styles.active]}
            >
              <Text
                style={[styles.text, custom === value && styles.activeText]}
              >
                {value
                  ? tr
                    ? "Kişiselleştir"
                    : "Customize"
                  : (tr ? 'ScoutWise Bakışı' : 'ScoutWise View')}
              </Text>
            </Pressable>
          ))}
        </View>
        {!!players.length && <Pressable testID="matchup-configure-sources" accessibilityRole="button"
          onPress={() => setOpen(true)} style={styles.sourceButton}>
          <Text style={styles.activeText}>{tr ? 'Veri Kaynakları' : 'Data Sources'}</Text>
        </Pressable>}
      </View>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.modal} accessibilityViewIsModal testID="matchup-source-dialog">
            <View style={styles.heading}>
              <Text style={styles.title}>
                {tr ? "Veri Kaynaklarını Ayarla" : "Configure Data Sources"}
              </Text>
              <Pressable
                testID="matchup-close-sources"
                onPress={() => setOpen(false)}
                accessibilityRole="button"
                accessibilityLabel={tr ? "Kapat" : "Close"}
                style={styles.close}
              >
                <X color={MUTED} size={20} />
              </Pressable>
            </View>
            <Text style={styles.hint}>
              {tr
                ? "Her oyuncu için son bir yılın tüm verilerini veya belirli ülke, lig ve takım kayıtlarını seç."
                : "Choose all data from the last year or individual country, league and team records for each player."}
            </Text>
            {loading ? (
              <ActivityIndicator color={ACCENT} />
            ) : error ? (
              <Pressable onPress={() => setRetry((value) => value + 1)}>
                <Text style={{ color: DANGER }}>{error}</Text>
                <Text style={styles.activeText}>
                  {tr ? "Tekrar dene" : "Retry"}
                </Text>
              </Pressable>
            ) : (
              <ScrollView contentContainerStyle={{ gap: 16 }}>
                {!players.length && (
                  <Text style={styles.hint}>
                    {tr
                      ? "Lig verileri, Lig Havuzu’nda seçtiğin lig ve rol filtrelerinden hesaplanır. Oyuncu eklediğinde burada oyuncunun veri kaynaklarını seçebilirsin."
                      : "League data uses the league and role filters selected in League Pool. Add a player to choose their data sources here."}
                  </Text>
                )}
                {players.map((row) => {
                  const available = options[row.id] || [];
                  const selected = sources[row.id] || [];
                  return (
                    <View key={row.id} style={styles.player}>
                      <Text style={styles.title}>{row.player.name}</Text>
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: !selected.length }}
                        onPress={() => update(row.id, [])}
                        style={[
                          styles.sourceButton,
                          !selected.length && styles.active,
                        ]}
                      >
                        <Text style={styles.text}>
                          {tr
                            ? "Tüm Veriler (Son 1 Yıl)"
                            : "All Data (Last 1 Year)"}
                        </Text>
                      </Pressable>
                      {available.map((option) => {
                        const active =
                          !selected.length || selected.includes(option.key);
                        return (
                          <Pressable
                            key={option.key}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: active }}
                            onPress={() => {
                              const next = !selected.length
                                ? available
                                    .map((item) => item.key)
                                    .filter((key) => key !== option.key)
                                : active
                                  ? selected.filter((key) => key !== option.key)
                                  : [...selected, option.key];
                              update(
                                row.id,
                                next.length === available.length ? [] : next,
                              );
                            }}
                            style={[
                              styles.sourceButton,
                              active && styles.active,
                            ]}
                          >
                            <Text
                              style={active ? styles.activeText : styles.text}
                            >
                              {active ? "✓" : "○"}
                            </Text>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.text}>
                                {option.competition} · {option.team}
                              </Text>
                              <Text style={styles.hint}>
                                {option.country} · {option.matchCount}{" "}
                                {tr ? "maç" : "matches"}
                              </Text>
                            </View>
                          </Pressable>
                        );
                      })}
                      {!available.length && (
                        <Text style={styles.hint}>
                          {tr
                            ? "Ayrı lig/takım kaydı yok; yıllık toplam veri kullanılır."
                            : "No separate competition records; annual data is used."}
                        </Text>
                      )}
                    </View>
                  );
                })}
              </ScrollView>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => setOpen(false)}
              style={styles.sourceButton}
            >
              <Text style={styles.activeText}>{tr ? "Tamam" : "Done"}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const { JADE: ACCENT, CARD, DANGER, LINE, MUTED, PANEL, SELECTED, TEXT, themeColor } = colors;
  const styles = StyleSheet.create({
    panel: { paddingTop: 12, borderTopWidth: 1, borderColor: LINE, gap: 8 },
    title: { color: TEXT, fontWeight: '600', fontSize: 14, flexShrink: 1 },
    heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    close: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
    sourceButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 7, borderWidth: 1, borderColor: LINE, backgroundColor: CARD },
    switchRow: { flexDirection: 'row', borderWidth: 1, borderColor: LINE, backgroundColor: CARD, padding: 3 },
    option: { flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 6 },
    active: { backgroundColor: SELECTED },
    text: { color: TEXT, fontWeight: '600', fontSize: 12, textAlign: 'center' },
    activeText: { color: ACCENT, fontWeight: '600', fontSize: 12 },
    hint: { color: MUTED, fontSize: 12, lineHeight: 18 },
    backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16, backgroundColor: themeColor('rgba(0,0,0,0.7)', 'surface') },
    modal: { width: '100%', maxWidth: 560, maxHeight: '85%', backgroundColor: PANEL, borderWidth: 1, borderColor: LINE, padding: 14, gap: 12 },
    player: { gap: 6, paddingBottom: 12, borderBottomWidth: 1, borderColor: LINE },
  });
  return { ACCENT, DANGER, MUTED, styles };
});
