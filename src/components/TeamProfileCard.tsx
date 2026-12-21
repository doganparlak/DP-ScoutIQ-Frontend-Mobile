import ReportPlayerPortrait from './ReportPlayerPortrait';
import { tableCellValue } from '@/utils/tableCellValue';
import { Team } from "@/services/teamPool";
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import {
BarChart3,
BookmarkPlus,
Building2,
Check,
FileText,
Globe2,
MapPin,
ListChecks,
ShieldCheck,
Trophy,
UserCog,
UsersRound,
} from "lucide-react-native";
import { Image,Pressable,StyleSheet,Text,View } from "react-native";

export default function TeamProfileCard({
  team,
  tr,
  onAnalyze,
  onFixtures,
  onSave,
  onOpenReport,
  saved = false,
  saving = false,
  reportBusy = false,
  portfolio = false,
}: {
  team: Team;
  tr: boolean;
  onAnalyze?: () => void;
  onFixtures?: () => void;
  onSave?: () => void;
  onOpenReport?: () => void;
  saved?: boolean; saving?: boolean; reportBusy?: boolean; portfolio?: boolean;
}) {
  const themed = useThemedStyles(getModuleTheme);
  const {s, ACCENT} = themed;

  return (
    <>
      {(onAnalyze || onSave || onOpenReport || onFixtures) && <View style={s.actions}>
        {onSave && <Pressable accessibilityRole="button" disabled={saved || saving} accessibilityState={{disabled: saved || saving, busy: saving}} onPress={onSave} style={[s.button, portfolio && s.portfolioButton, {flex:1.2}, (saved || saving) && {opacity: .65}]}>{saved ? <Check size={18} color={ACCENT} /> : !portfolio && <BookmarkPlus size={18} color={ACCENT} />}<Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[s.actionText, portfolio && s.portfolioActionText]}>{saved ? (tr ? 'Kaydedildi' : 'Saved') : saving ? (tr ? 'Kaydediliyor…' : 'Saving…') : (tr ? 'Kaydet' : 'Save')}</Text></Pressable>}
        {onFixtures && <Pressable accessibilityRole="button" onPress={onFixtures} style={[s.button, portfolio && s.portfolioButton]}>{!portfolio && <ListChecks size={18} color={ACCENT}/>}<Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[s.actionText, portfolio && s.portfolioActionText]}>{tr ? 'Fikstür' : 'Fixtures'}</Text></Pressable>}
        {onOpenReport && <Pressable accessibilityRole="button" disabled={reportBusy} onPress={onOpenReport} style={[s.button, portfolio && s.portfolioButton, reportBusy && {opacity: .5}]}>{!portfolio && <FileText size={18} color={ACCENT} />}<Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[s.actionText, portfolio && s.portfolioActionText]}>{reportBusy ? (tr ? 'Rapor yükleniyor…' : 'Loading report…') : (tr ? 'Raporu Aç' : 'Open Report')}</Text></Pressable>}
        {onAnalyze && <Pressable accessibilityRole="button" onPress={onAnalyze} style={[s.button, portfolio && s.portfolioButton]}>{!portfolio && <BarChart3 size={18} color={ACCENT} />}<Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[s.actionText, portfolio && s.portfolioActionText]}>{tr ? 'Analiz' : 'Analyze'}</Text></Pressable>}
      </View>}
    <View style={[s.card, portfolio && s.portfolioCard]}>
      <View style={s.identity}>
        <View style={[s.logo, portfolio && s.portfolioLogo]}>
          {team.logoUrl ? (
            <Image
              source={{ uri: team.logoUrl }}
              style={{ width: 60, height: 60 }}
              resizeMode="contain"
            />
          ) : (
            <ShieldCheck size={44} color={ACCENT} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          {!portfolio && <Text style={s.eyebrow}>{tr ? "TAKIM PROFİLİ" : "TEAM PROFILE"}</Text>}
          <Text style={[s.name, portfolio && s.portfolioName]}>{team.name}</Text>
          <Text style={s.label}>
            {team.country}
            {team.city ? ` · ${team.city}` : ""}
          </Text>
        </View>
      </View>
      <View style={s.tiles}>
        {[
          [Globe2, tr ? "Ülke" : "Country", team.country],
          [Building2, tr ? "Şehir" : "City", team.city],
          [Trophy, tr ? "Lig" : "League", team.league],
          [UsersRound, tr ? "Oyuncu Adedi" : "Player Count", team.playerCount],
          [UserCog, tr ? "Teknik Direktör" : "Head Coach", team.coachName],
          [MapPin, tr ? "Stadyum" : "Stadium", team.stadiumName],
        ].map(([Icon, label, value]: any) => (
          <View key={label} style={[s.tile, portfolio && s.portfolioTile]}>
            <View style={s.identity}>
              {!portfolio && <Icon size={16} color={ACCENT} />}
              <Text style={[s.label, { flex: 1 }]}>{label}</Text>
            </View>
            {Icon === UserCog && team.coachName ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
                <ReportPlayerPortrait imageUrl={team.coachImageUrl} accent={ACCENT} size={32} workspace={portfolio}/>
                <Text style={[s.value, {flex: 1, marginTop: 0}]}>{tableCellValue(value)}</Text>
              </View>
            ) : <Text style={s.value}>{tableCellValue(value)}</Text>}
          </View>
        ))}
      </View>
    </View>
    </>
  );
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {ACCENT, CARD, JADE, LINE, MUTED, PANEL, TEXT, themeColor} = colors;

  const s = StyleSheet.create({
  portfolioButton: { borderRadius: 0, borderColor: LINE, backgroundColor: CARD },
  portfolioActionText: { color: JADE, fontWeight: '600' },
  portfolioCard: { borderRadius: 0, borderWidth: 0, padding: 0, backgroundColor: PANEL },
  portfolioLogo: { borderRadius: 0, borderColor: LINE, backgroundColor: CARD },
  portfolioName: { fontWeight: '700' },
  portfolioTile: { borderRadius: 0, backgroundColor: CARD },
  card: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 18,
    padding: 12,
    gap: 16,
  },
  identity: { flexDirection: "row", alignItems: "center", gap: 10 },
  logo: {
    width: 76,
    height: 76,
    borderWidth: 1,
    borderColor: ACCENT,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: { color: themeColor('#91A99B', 'text'), fontSize: 9, fontWeight: '800', letterSpacing: 1.5, marginBottom: 6 },
  label: { fontSize: 12, color: MUTED, fontWeight: "700", marginBottom: 6 },
  name: { fontSize: 23, fontWeight: "900", color: TEXT, marginBottom: 6 },
  actions: {flexDirection: 'row', gap: 6, marginBottom: 14},
  actionText: {color: ACCENT, fontWeight: '800', fontSize: 13, flexShrink: 1, textAlign: 'center'},
  button: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    borderWidth: 1,
    borderColor: ACCENT,
    borderRadius: 12,
    backgroundColor: themeColor("rgba(22,163,74,0.06)", 'surface'),
    paddingHorizontal: 6,
    paddingVertical: 9,
    flexDirection: "row",
    gap: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  tiles: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "space-between",
  },
  tile: {
    width: "48%",
    padding: 10,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 14,
    backgroundColor: themeColor("rgba(255,255,255,.025)", 'surface'),
  },
  value: { fontSize: 14, color: TEXT, fontWeight: "800", marginTop: 8 },
});
  return {ACCENT, CARD, LINE, MUTED, TEXT, s, themeColor};
});
