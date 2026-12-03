import { useWorkspaceActionAd } from '@/ads/useWorkspaceActionAd';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { FileText } from "lucide-react-native";
import { useState } from "react";
import {
ActivityIndicator,
Alert,
Pressable,
StyleSheet,
Text,
View,
} from "react-native";
import PostMatchReportModal from "./PostMatchReportModal";
import PreMatchReportModal from './PreMatchReportModal';

import {
FavoriteMatch,
MatchFixture,
matchReportAction,
matchSaveType,
} from "@/services/matchPool";
export default function MatchReportActions({
  fixture,
  favorites,
  tr,
  onOpenPlans,
  phaseOnly = false,
  strictPhase = false,
  topSpacing = 12,
  scoutWisePredicted = false,
  portfolio = false,
}: {
  fixture: MatchFixture;
  favorites: FavoriteMatch[];
  tr: boolean;
  onOpenPlans: () => void;
  phaseOnly?: boolean;
  strictPhase?: boolean;
  topSpacing?: number;
  scoutWisePredicted?: boolean;
  portfolio?: boolean;
}) {
  const themed = useThemedStyles(getModuleTheme);
  const {s, ACCENT, JADE, MUTED} = themed;
  const accent = portfolio ? JADE : ACCENT;

  const ads = useWorkspaceActionAd();
  const [preMatchOpen, setPreMatchOpen] = useState(false);
  const [postMatchOpen, setPostMatchOpen] = useState(false);
  const phase = matchSaveType(fixture);
  const types = phaseOnly ? (phase ? [phase] : []) : ["pre_match", "post_match"] as const;
  return (
    <View style={[s.row, { marginTop: topSpacing }, scoutWisePredicted && { alignItems: 'stretch' }]}>
      {ads.fallback}
      {types.map((type) => {
        const saved = favorites.find(
          (f) =>
            f.fixture.fixtureId === fixture.fixtureId && f.reportType === type,
        );
        const action = matchReportAction(fixture, type, saved);
        const enabled = (!strictPhase || phase === type) && (action === "generate" || action === "view" || action === "processing");
        const showForecast = scoutWisePredicted && type === 'pre_match' && phase === 'pre_match' && enabled;
        const title =
          type === "pre_match"
            ? tr
              ? "Maç Önü Raporu"
              : "Pre-Match Report"
            : tr
              ? "Maç Sonu Raporu"
              : "Post-Match Report";
        return (
          <Pressable
            key={type}
            testID={`match-report-${type}-${action}`}
            accessibilityRole="button"
            accessibilityState={{
              disabled: !enabled || ads.busy,
              busy: action === "processing",
            }}
            disabled={!enabled || ads.busy}
            style={[s.button, portfolio && s.portfolioButton, showForecast && s.forecastButton, !enabled && { opacity: 0.4 }]}
            onPress={async () => {
              try {
                await ads.run(type === 'pre_match' ? 'preMatchReport' : 'postMatchReport', () => {
                  if (type === "post_match") setPostMatchOpen(true);
                  else setPreMatchOpen(true);
                });
              } catch (error) {
                Alert.alert(tr ? 'Rapor hatası' : 'Report error', String(error));
              }
            }}
          >
            <View style={s.buttonTitle}>
              {action === "processing" ? (
                <ActivityIndicator size="small" color={showForecast ? JADE : accent} />
              ) : (
                !portfolio && <FileText size={16} color={showForecast ? JADE : enabled ? accent : MUTED} />
              )}
              <Text numberOfLines={portfolio ? 2 : 1} style={[s.label, portfolio && s.portfolioLabel, { color: showForecast ? JADE : enabled ? accent : MUTED }]}>{title}</Text>
            </View>
            {showForecast && <Text style={s.forecastHint}>{tr ? 'ScoutWise’ın tahminini gör' : 'See ScoutWise’s prediction'}</Text>}
          </Pressable>
        );
      })}
      {preMatchOpen && <PreMatchReportModal fixture={fixture} tr={tr} onOpenPlans={onOpenPlans} onClose={() => setPreMatchOpen(false)} />}
      {postMatchOpen && <PostMatchReportModal visible onOpenPlans={onOpenPlans} onClose={() => setPostMatchOpen(false)} fixture={fixture} tr={tr} />}
    </View>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {ACCENT, CARD, JADE, LINE, MUTED, SELECTED} = colors;
  const s = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, alignItems: "center" },
  button: {
    flex: 1,
    minWidth: 0,
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: ACCENT,
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 11,
  },
  portfolioButton: { borderRadius: 0, borderColor: LINE, backgroundColor: CARD },
  portfolioLabel: { fontSize: 12, fontWeight: '600' },
  buttonTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, maxWidth: '100%' },
  forecastButton: { flexDirection: 'column', gap: 4, borderRadius: 0, borderColor: JADE, backgroundColor: SELECTED },
  forecastHint: { color: MUTED, fontSize: 11, lineHeight: 15, textAlign: 'center' },
  label: { flexShrink: 1, textAlign: "center", fontSize: 10.5, fontWeight: "800" },
});
  return {ACCENT, JADE, MUTED, s};
});
