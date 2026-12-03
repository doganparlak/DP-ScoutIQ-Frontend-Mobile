import { ReportRewardContext } from '@/ads/useReportReward';
import { useContext, useEffect } from 'react';
import RewardUnlockButton from './RewardUnlockButton';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { LockKeyhole } from 'lucide-react-native';
import { Pressable,StyleSheet,Text,View } from 'react-native';


type LockedDetailKind='attack'|'defense'|'strengths'|'weaknesses'|'standout'|'momentum'|'teamRisks'|'thirdTeamAnalysis'|'secondStandout'|'matchForecast'|'thirdSquadPlayer'|'opponentData';
export default function TeamReportLockedDetail({ tr, onOpenPlans, kind, titleOverride, messageOverride }: {
  tr: boolean;
  onOpenPlans: () => void;
  kind: LockedDetailKind;
  titleOverride?: string;
  messageOverride?: string;
}) {
  const reward = useContext(ReportRewardContext);
  const canWatch = reward?.available && reward.activeSection === kind;
  useEffect(() => { if (canWatch) reward?.prepare(kind); }, [canWatch, kind, reward]);
  const { MUTED, styles } = useThemedStyles(getModuleTheme);

 const titles:Record<LockedDetailKind,{tr:string;en:string}>={
  attack:{tr:'Detaylı Takım Planı',en:'Detailed Team Plan'},defense:{tr:'Detaylı Takım Planı',en:'Detailed Team Plan'},strengths:{tr:'Detaylı Değerlendirme',en:'Detailed Assessment'},weaknesses:{tr:'Detaylı Değerlendirme',en:'Detailed Assessment'},
  standout:{tr:'Oyuncu Açıklamaları',en:'Player Explanations'},momentum:{tr:'Maç Okuması',en:'Match Outlook'},teamRisks:{tr:'Zayıf Yönler & Riskler',en:'Weaknesses & Risks'},
  thirdTeamAnalysis:{tr:'3. Takım Analizi',en:'Third Team Analysis'},secondStandout:{tr:'2. Öne Çıkan Oyuncu',en:'Second Standout Player'},
  opponentData:{tr:'Rakip Verileri',en:'Opponent Data'},
  thirdSquadPlayer:{tr:'3. Oyuncu',en:'Third Player'},
  matchForecast:{tr:'Detaylı Maç Öngörüsü',en:'Detailed Match Forecast'},
 };
 const title=titleOverride ?? titles[kind][tr?'tr':'en'];
 const messages:Record<LockedDetailKind,{tr:string;en:string}>={
  attack:{tr:"Takım hücum planının açıklamalarını görmek için Plus veya Pro'ya geç.",en:'Switch to Plus or Pro to reveal the explanations for the team attack plan.'},
  defense:{tr:"Takım savunma planının açıklamalarını görmek için Plus veya Pro'ya geç.",en:'Switch to Plus or Pro to reveal the explanations for the team defense plan.'},
  strengths:{tr:"Güçlü yönlerinin açıklamalarını görmek için Plus veya Pro'ya geç.",en:'Switch to Plus or Pro to reveal the explanations for the strengths.'},
  weaknesses:{tr:"Zayıf yönlerinin açıklamalarını görmek için Plus veya Pro'ya geç.",en:'Switch to Plus or Pro to reveal the explanations for the weaknesses.'},
  standout:{tr:"Göze çarpan oyuncuların açıklamalarını görmek için Plus veya Pro'ya geç.",en:'Switch to Plus or Pro to reveal the standout player explanations.'},
  momentum:{tr:"Maç okumasını görmek için Plus veya Pro'ya geç.",en:'Switch to Plus or Pro to reveal the match outlook.'},
  teamRisks:{tr:"Takımın zayıf yönlerini ve risklerini görmek için Plus veya Pro'ya geç.",en:'Switch to Plus or Pro to reveal the team weaknesses and risks.'},
  thirdTeamAnalysis:{tr:"Üçüncü takım analizini görmek için Plus veya Pro'ya geç.",en:'Switch to Plus or Pro to reveal the third team analysis.'},
  secondStandout:{tr:"İkinci öne çıkan oyuncuyu görmek için Plus veya Pro'ya geç.",en:'Switch to Plus or Pro to reveal the second standout player.'},
  opponentData:{tr:"Rakip Oyun Profili ve Rakipten Gelen Tehdit bölümlerini görmek için Plus veya Pro’ya geç.",en:"Switch to Plus or Pro to view Opponent Playing Profile and Opponent Threat."},
  thirdSquadPlayer:{tr:"Daha fazla oyuncu görmek için Plus veya Pro'ya geç.",en:'Switch to Plus or Pro to see more players.'},
  matchForecast:{tr:"Skor farkı dağılımı, gol dağılımı, devre bazlı gol ve karşılıklı gol için PLUS veya PRO'ya geç.",en:'Switch to PLUS or PRO to unlock goal margin distribution, goal distribution, goals by half and both teams to score.'},
 };
 const message=messageOverride ?? messages[kind][tr?'tr':'en'];
  return (
    <View style={styles.card} testID={`report-locked-${kind}`}>
      <View style={styles.heading}>
        <View style={styles.icon}><LockKeyhole size={16} color={MUTED} strokeWidth={2.3} /></View>
        <Text style={styles.title}>{title}</Text>
      </View>
      <Text style={styles.message}>{message.split(/\b(PLUS|PRO)\b/gi).map((part, index) => {
        const plan = part.toUpperCase();
        if (plan === 'PLUS') return <Text key={index} style={styles.plus}>PLUS</Text>;
        if (plan === 'PRO') return <Text key={index} style={styles.pro}>PRO</Text>;
        return part;
      })}</Text>
      {canWatch && reward && <RewardUnlockButton loading={reward.busy === kind} disabled={!!reward.busy}
        onPress={() => void reward.watch(kind)} />}
      <Pressable accessibilityRole="button" onPress={onOpenPlans}
        style={({ pressed }) => [styles.planButton, pressed && styles.pressed]}>
        <Text style={[styles.planLabel, canWatch && styles.secondaryLabel]}>{tr ? 'Plan Yönetimi' : 'Manage Plan'}</Text>
      </Pressable>
    </View>
  );
}

const getModuleTheme = createThemedStyles(({ JADE, LINE, MUTED, PANEL, RAIL, TEXT, themeColor }: ThemeColors) => ({
  MUTED,
  styles: StyleSheet.create({
    card: { gap: 10, padding: 12, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    heading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    icon: { width: 30, height: 30, borderWidth: 1, borderColor: LINE, backgroundColor: RAIL,
      alignItems: 'center', justifyContent: 'center' },
    title: { flex: 1, color: TEXT, fontSize: 14, lineHeight: 19, fontWeight: '600' },
    message: { color: MUTED, fontSize: 13, lineHeight: 19 },
    plus: { color: themeColor('#86AACC', 'text'), fontWeight: '700' },
    pro: { color: JADE, fontWeight: '700' },
    planButton: { minHeight: 44, borderWidth: 1, borderColor: LINE, backgroundColor: RAIL,
      alignItems: 'center', justifyContent: 'center', padding: 10 },
    planLabel: { color: JADE, fontSize: 13, fontWeight: '600' },
    secondaryLabel: { color: MUTED },
    pressed: { opacity: .82 },
  }),
}));
