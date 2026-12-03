import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { portfolioViewportHeight } from "@/utils/portfolioLayout";
import { BookmarkX } from "lucide-react-native";
import React from "react";
import {
ActivityIndicator,
Pressable,
ScrollView,
StyleSheet,
Text,
useWindowDimensions,
View,
} from "react-native";

import { matchDateOnly,MatchFixture,matchScore } from "@/services/matchPool";
import { comparisonSourceShortLabel } from "@/utils/comparisonSourceLabel";
import { shortCountry,shortTeam } from "@/utils/seasonTableLabels";
export default function MatchPortfolioTable({
  rows,
  selectedId,
  tr,
  loading,
  deletingId,
  onSelect,
  onDelete,
}: {
  rows: MatchFixture[];
  selectedId?: number;
  tr: boolean;
  loading: boolean;
  deletingId: number | null;
  onSelect: (id: number) => void;
  onDelete: (f: MatchFixture) => void;
}) {
  const themed = useThemedStyles(getModuleTheme);
  const {s, LINE, ACCENT, DANGER} = themed;

  const { height } = useWindowDimensions();
  const flex = [1.5, 0.55, 0.6, 0.9, 0.65];
  const cells = (values: string[], header = false) => (
    values.map((value, index) => (
      <Text
        key={index}
        numberOfLines={2}
        style={[s.cell, { flex: flex[index] }, index === 0 && s.name, header && s.headerText]}
      >
        {value}
      </Text>
    ))
  );
  return (
    <View
      style={{
        marginTop: 10,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: LINE,
      }}
    >
      <View style={[s.row, s.header, { marginRight: 5 }]}>
        {cells(
          tr
            ? ["Maç Adı", "Ülke", "Lig", "Zaman", "Skor"]
            : ["Match Name", "Ctry", "Leag.", "Date", "Score"],
          true,
        )}
        <View style={s.deleteCell} />
      </View>
      <ScrollView
        nestedScrollEnabled
        style={{
          maxHeight: portfolioViewportHeight(height),
        }}
        contentContainerStyle={{ paddingRight: 5 }}
      >
        {loading ? (
          <ActivityIndicator color={ACCENT} style={{ margin: 30 }} />
        ) : rows.length ? (
          rows.map((f) => (
            <Pressable
              key={f.fixtureId}
              testID={`portfolio-match-${f.fixtureId}`}
              accessibilityRole="button"
              accessibilityLabel={f.name}
              accessibilityState={{ selected: selectedId === f.fixtureId }}
              onPress={() => onSelect(f.fixtureId)}
              style={[s.row, selectedId === f.fixtureId && s.selected]}
            >
              {cells([
                [shortTeam(f.homeTeam.name), shortTeam(f.awayTeam.name)].filter(Boolean).join(" – "),
                shortCountry(f.country.name),
                comparisonSourceShortLabel({
                  competition: f.league.name,
                  team: "",
                }),
                matchDateOnly(f.startingAt),
                matchScore(f),
              ])}
              <View style={s.deleteCell}>
                <Pressable
                  testID={`portfolio-match-delete-${f.fixtureId}`}
                  accessibilityLabel={
                    tr
                      ? `${f.name} maçını portföyden kaldır`
                      : `Remove ${f.name} from portfolio`
                  }
                  disabled={deletingId !== null}
                  onPress={(e) => {
                    e.stopPropagation();
                    onDelete(f);
                  }}
                  style={{ paddingVertical: 12, paddingHorizontal: 3 }}
                >
                  {deletingId === f.fixtureId ? (
                    <ActivityIndicator size="small" color={DANGER} />
                  ) : (
                    <BookmarkX size={16} color={s.headerText.color} />
                  )}
                </Pressable>
              </View>
            </Pressable>
          ))
        ) : (
          <Text style={s.empty}>
            {tr
              ? "Gösterilecek kayıtlı maç yok."
              : "No saved matches to display."}
          </Text>
        )}
      </ScrollView>
    </View>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {ACCENT, DANGER, JADE, LINE, MUTED, PANEL, SELECTED, TABLE_HEADER, TEXT} = colors;

  const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    borderBottomWidth: 1,
    borderColor: LINE,
    backgroundColor: PANEL,
    paddingHorizontal: 4,
    overflow: "hidden",
  },
  header: { backgroundColor: TABLE_HEADER },
  selected: { borderColor: JADE, backgroundColor: SELECTED },
  cell: {
    minWidth: 0,
    paddingVertical: 10,
    paddingHorizontal: 2,
    textAlign: "center",
    color: TEXT,
    fontSize: 11.5,
  },
  name: { textAlign: "left", paddingLeft: 8, paddingRight: 4, fontSize: 13, fontWeight: "600" },
  headerText: { color: MUTED, fontSize: 11, lineHeight: 14, fontWeight: "600" },
  deleteCell: { width: 26, alignItems: "center", justifyContent: "center" },
  empty: { textAlign: "center", padding: 16, color: MUTED },
});
  return {ACCENT, DANGER, LINE, MUTED, TEXT, s};
});
