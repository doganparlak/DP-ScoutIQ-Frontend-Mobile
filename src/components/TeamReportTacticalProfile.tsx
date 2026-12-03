import { formatReportNumber, formatStoredReportMetric } from '@/utils/reportFormat';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { useEffect,useState } from 'react';
import { Pressable,StyleSheet,Text,View } from 'react-native';
import TeamReportHeader from './TeamReportHeader';

import { matchPoolRequest } from '@/services/api';
import type { PlayedMatch } from '@/services/teamAnalysis';
import type { PostMatchCardData } from '@/services/matchPool';
import { MatchReportSelector } from './MatchReportPlayerAnalysis';
import type { Team } from '@/services/teamPool';
import { hasNonZeroReportValue,matchMetricLabel,playerGoalsConcededLabel } from '@/utils/matchReportMetrics';
import { attackingStyleMetricLabel, defensiveStyleMetricLabel } from '@/utils/teamStyleMetricLabels';
import ActionSpinner from './ActionSpinner';
import ReportPlayerPortrait from './ReportPlayerPortrait';
import TeamReportLockedDetail from './TeamReportLockedDetail';
import TeamReportMetricGrid from './TeamReportMetricGrid';
type Item={title?:string;description?:string;name?:string;averageRating?:number|null;imageUrl?:string|null;position?:string;metrics:{label:string;value:string;contributes?:boolean}[]};
type Profile={themes:Item[];players:Item[];hasMoreThemes?:boolean;hasMorePlayers?:boolean};
type TacticalAccess = {tr:boolean;kind:'attack'|'defense';active:boolean;free:boolean;onOpenPlans:()=>void;rewarded:boolean};
export default function TeamReportTacticalProfile({team,matches,tr,kind,active,free,onOpenPlans,reportId,rewarded,fixtureId}:TacticalAccess & {team:Pick<Team,'id'|'name'|'logoUrl'|'leagueId'>;matches:PlayedMatch[];reportId?:string;fixtureId?:number}){
  const themed = useThemedStyles(getModuleTheme);
  const {JADE, s, MUTED} = themed;

 const [mode,setMode]=useState<'strategy'|'players'>('strategy'),[profile,setProfile]=useState<Profile|null>(null),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 const [requested,setRequested]=useState(false);
 useEffect(()=>{if(active)setRequested(true);},[active]);
 const key=matches.map(m=>m.fixtureId).join(',');
 useEffect(() => {
   if (!requested) return;
   let cancelled = false;
   setProfile(null);
   setError(false);
   const loading = fixtureId === undefined
     ? matchPoolRequest<Profile>(`/team-analysis/report-profile/${kind}?rewarded=${rewarded}`, {
       teamId:Number(team.id), leagueId:team.leagueId, fixtureIds:key.split(',').map(Number), reportId,
     })
     : matchPoolRequest<Profile>(`/match-pool/fixtures/${fixtureId}/saved-report/tactical-profile/${kind}?teamId=${team.id}&language=${tr ? 'tr' : 'en'}&rewarded=${rewarded}`);
   loading.then(value => { if (!cancelled) setProfile(value); })
     .catch(() => { if (!cancelled) setError(true); });
   return () => { cancelled = true; };
 }, [team.id, team.leagueId, key, kind, tr, retry, requested, free, reportId, rewarded, fixtureId]);
 const attack = kind === 'attack';
 const accent = JADE;
 const strategy=attack?(tr?'Takım Hücum Planı':'Team Attack Plan'):(tr?'Takım Savunma Planı':'Team Defense Plan');
 const players=attack?(tr?'Kilit Hücum Oyuncuları':'Key Attacking Players'):(tr?'Kilit Savunma Oyuncuları':'Key Defensive Players');
 const isStrategy = mode === 'strategy';
 const locked = free && !rewarded;
 const hasSecondCard = isStrategy ? profile?.hasMoreThemes : profile?.hasMorePlayers;
 const secondCardTitle = isStrategy
   ? (attack ? (tr ? '2. Takım Hücum Planı' : 'Second Team Attack Plan') : (tr ? '2. Takım Savunma Planı' : 'Second Team Defense Plan'))
   : (attack ? (tr ? '2. Kilit Hücum Oyuncusu' : 'Second Key Attacking Player') : (tr ? '2. Kilit Savunma Oyuncusu' : 'Second Key Defensive Player'));
 const locale = tr ? 'tr' : 'en';
 const metricLabel = (label: string) => defensiveStyleMetricLabel(label, tr)
   ?? attackingStyleMetricLabel(label, tr)
   ?? (tr && label.startsWith('Opponent ') ? `Rakip · ${matchMetricLabel(label.slice(9), locale)}` : matchMetricLabel(label, locale));

 return <View style={{gap:13}}>
   {fixtureId !== undefined && <TeamReportHeader team={team} matches={1} tr={tr} accent={accent}/>}
   <View style={s.frame}>
     <View style={s.switch} accessibilityRole="tablist">{(['strategy', 'players'] as const).map(value => (
       <Pressable key={value} accessibilityRole="tab" accessibilityState={{selected:mode===value}} onPress={() => setMode(value)}
         style={[s.option, mode===value && s.selected]}>
         <Text style={[s.optionText, {color:mode===value ? accent : MUTED}]}>{value==='strategy' ? strategy : players}</Text>
       </Pressable>
     ))}</View>
     <Text style={s.caption}>{isStrategy
       ? (tr ? 'Takım adetleri maç başına. Paylar ve oranlar kendi birimleriyle gösterilir.' : 'Team counts are per match. Shares and ratios retain their units.')
       : (tr ? 'Oyuncu adetleri 90 dakika başına. Oranlar yüzde olarak gösterilir.' : 'Player counts are per 90 minutes. Rates retain their percentages.')}</Text>
   </View>
   {!profile ? error
     ? <View style={s.frame}><Text style={s.caption}>{tr ? 'Profil hazırlanamadı.' : 'Unable to prepare profile.'}</Text><Pressable accessibilityRole="button" style={s.retry} onPress={() => setRetry(r => r + 1)}><Text style={{color:accent}}>{tr ? 'Tekrar Dene' : 'Retry'}</Text></Pressable></View>
     : <View style={s.center}><ActionSpinner color={accent} size={28}/><Text style={s.caption}>{tr ? 'Profil hazırlanıyor…' : 'Preparing profile…'}</Text></View>
     : !(isStrategy ? profile.themes : profile.players).length
       ? <Text style={s.caption}>{tr ? 'Bu bölüm için yeterli maç verisi bulunamadı.' : 'There is not enough match data for this section.'}</Text>
       : (isStrategy ? profile.themes : profile.players).slice(0, locked ? 1 : 2).map((item, index) => {
       const metrics = item.metrics.filter(metric => metric.contributes || hasNonZeroReportValue(metric.value)).slice(0, 4)
         .map(metric => ({
           label: (!isStrategy ? playerGoalsConcededLabel(metric.label, locale) : undefined) ?? metricLabel(metric.label),
           value: formatStoredReportMetric(metric.value, tr),
         }));
       return (
         <View key={index} style={s.frame}>
           {isStrategy ? <>
             <Text style={s.title}>{item.title}</Text>
             {!!item.description && <Text style={s.caption}>{item.description}</Text>}
           </> : <View style={s.playerHeader}>
             <ReportPlayerPortrait workspace imageUrl={item.imageUrl} accent={accent} size={51}/>
             <View style={{flex:1,gap:6}}>
               <Text style={s.title}>{item.name}</Text>
               {!!item.position && <Text style={s.caption}>{tr ? ({goalkeeper:'Kaleci',defender:'Savunma',midfielder:'Orta Saha',attacker:'Hücum',forward:'Hücum'}[item.position.toLowerCase()] || item.position) : item.position}</Text>}
             </View>
             {attack && item.averageRating != null && <View style={s.rating}>
               <Text style={s.value}>{formatReportNumber(item.averageRating, tr, { minimumFractionDigits: 2 })}</Text>
               <Text style={s.caption}>{tr ? 'Puan' : 'Rating'}</Text>
             </View>}
           </View>}
           <TeamReportMetricGrid metrics={metrics} />
         </View>
       );
     })}
   {profile && locked && hasSecondCard && <TeamReportLockedDetail
     tr={tr} kind={kind} onOpenPlans={onOpenPlans}
     titleOverride={secondCardTitle}
     messageOverride={isStrategy
       ? (tr ? 'Diğer takım planını görmek için PLUS veya PRO’ya geç.' : 'Switch to PLUS or PRO to see the second team plan.')
       : (tr ? 'Daha fazla oyuncu görmek için PLUS veya PRO’ya geç.' : 'Switch to PLUS or PRO to see more players.')}
   />}
 </View>;
}


export function PostMatchTacticalProfile({data,...access}:TacticalAccess & {data:PostMatchCardData}) {
  const {s, JADE: accent} = useThemedStyles(getModuleTheme);
  const [selectedId,setSelectedId] = useState<number>();
  const teams = [...data.teams].sort((a,b) => Number(a.location !== 'home') - Number(b.location !== 'home'));
  const team = teams.find(item => item.id === selectedId) ?? teams[0];
  if (!team) return null;
  return <View style={{gap:13}}>
    <View style={s.frame}>
      <MatchReportSelector workspace tr={access.tr} label={access.tr ? 'Takım Seçimi' : 'Select Team'} value={team.name}
        options={teams.map(item => ({id:item.id,name:item.name}))} onSelect={setSelectedId} accent={accent}/>
    </View>
    <TeamReportTacticalProfile key={team.id} {...access} matches={[]} fixtureId={data.fixture.id}
      team={{id:String(team.id),name:team.name,logoUrl:team.image_url}}/>
  </View>;
}

const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT} = colors;

  const s = StyleSheet.create({
    frame: { borderWidth: 1, borderColor: LINE, padding: 14, gap: 12, backgroundColor: PANEL },
    rating: { paddingLeft: 10, borderLeftWidth: 1, borderColor: LINE, alignItems: 'flex-end', gap: 3 },
    playerHeader: { flexDirection: 'row', alignItems: 'center', gap: 11 },
    title: { color: TEXT, fontSize: 17, fontWeight: '600' },
    caption: { fontSize: 13, lineHeight: 19, color: MUTED },
    switch: { flexDirection: 'row', gap: 4, padding: 4, borderWidth: 1, borderColor: LINE, backgroundColor: RAIL },
    option: { flex: 1, minHeight: 44, padding: 6, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL, justifyContent: 'center' },
    selected: { backgroundColor: SELECTED, borderColor: JADE },
    optionText: { fontSize: 12, textAlign: 'center', fontWeight: '600' },
    value: { color: TEXT, fontSize: 19, fontWeight: '600', fontVariant: ['tabular-nums'] },
    retry: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
    center: { alignItems: 'center', padding: 24, gap: 12 },
  });
  return { JADE, MUTED, s };
});
