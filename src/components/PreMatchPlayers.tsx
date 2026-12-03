import { formatReportNumber, formatReportPercent } from '@/utils/reportFormat';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { useEffect,useState } from 'react';
import { Image,Pressable,StyleSheet,Text,View } from 'react-native';
import { usePreMatchSection } from './PreMatchReportContext';

import { getPreMatchSquad,type PostMatchCardData,type PreMatchSquadUsage } from '@/services/matchPool';
import { playerMatchMetricLabel, normalizeMatchMetrics } from '@/utils/matchReportMetrics';
import ActionSpinner from './ActionSpinner';
import { MatchReportSelector } from './MatchReportPlayerAnalysis';
import ReportPlayerPortrait from './ReportPlayerPortrait';
import TeamReportLockedDetail from './TeamReportLockedDetail';
import TeamReportMetricGrid from './TeamReportMetricGrid';
export default function PreMatchPlayers({data,tr,active,free,onOpenPlans}:{data:PostMatchCardData;tr:boolean;active:boolean;free:boolean;onOpenPlans:()=>void}){
  const themed = useThemedStyles(getModuleTheme);
  const {ACCENT, s} = themed;

 const {result,error,loading,onRetry}=usePreMatchSection('squad');
 const [teamId,setTeamId]=useState<number>();
 const [portraitTeams,setPortraitTeams]=useState<PreMatchSquadUsage['teams']>();
 const teams=[...data.teams].sort((a,b)=>Number(a.location!=='home')-Number(b.location!=='home')),team=teams.find(t=>t.id===teamId)||teams[0],accent=ACCENT;
 const savedUsage=result?.teams.find(t=>t.team_id===team?.id);
 useEffect(()=>{if(!active||!result||result.teams.some(group=>{const summary=group.performance_summary;return [summary?.top_rated,...(summary?.featured_players||[]),summary?.development].some(player=>!!player?.player_image_url);} ))return;let cancelled=false;getPreMatchSquad(data.fixture.id).then(value=>{if(!cancelled)setPortraitTeams(value.teams);}).catch(()=>{});return()=>{cancelled=true;};},[active,data.fixture.id,result]);
 const usage=portraitTeams?.find(t=>t.team_id===team?.id)||savedUsage,summary=usage?.performance_summary;
 const source=summary?.featured_players?.length?summary.featured_players:[summary?.top_rated,...(summary?.top_scorers||[])];
 const featured=source.filter((p,i,arr)=>p&&arr.findIndex(v=>v?.player_id===p.player_id)===i).slice(0,2);
 const cards=[...featured.slice(0,free?1:2).map(p=>({player:p!,development:false})),...(summary?.development?[{player:summary.development,development:true}]:[])];
 return <View style={{gap:15}}><View style={s.frame}><MatchReportSelector workspace tr={tr} label={tr?'Takım Seçimi':'Select Team'} value={team?.name||'—'} options={teams.map(t=>({id:t.id,name:t.name,detail:t.location==='away'?tr?'Deplasman':'Away':tr?'Ev Sahibi':'Home'}))} onSelect={setTeamId} accent={accent}/></View>
 <View style={s.frame}><View style={s.hero}>{team?.image_url&&<Image source={{uri:team.image_url}} style={s.logo} resizeMode="contain"/>}<View style={{flex:1,gap:7}}><Text style={s.title}>{team?.name}</Text><Text style={s.caption}>{tr?'Son':'Last'} {usage?.sample_size??'—'} {tr?'tamamlanmış maç':'completed matches'}</Text></View></View><Text style={s.unit}>{tr?'Değerler 90 dk. başına':'Values per 90 min'}</Text>
 {loading?<View style={s.feedback}><ActionSpinner size={25} color={accent}/><Text style={s.caption}>{tr?'Oyuncu analizleri hazırlanıyor…':'Preparing player analyses…'}</Text></View>:error?<View style={s.feedback}><Text style={s.caption}>{tr?'Oyuncu analizleri yüklenemedi.':'Unable to load player analyses.'}</Text><Pressable style={s.tile} onPress={onRetry}><Text style={{color:accent}}>{tr?'Tekrar Dene':'Try Again'}</Text></Pressable></View>:<>
 {cards.map(({player,development},index)=>{const color=accent;const metrics=normalizeMatchMetrics((development?player.development_metrics:player.standout_metrics)||[]);const position=(player.position_name||'').toLowerCase();const order=player.position_id===24||/goalkeeper|kaleci/.test(position)?0:player.position_id===25||/defender|back|savunma/.test(position)?1:player.position_id===26||/midfielder|orta saha/.test(position)?2:player.position_id===27||/attacker|forward|hücum/.test(position)?3:4;return <View key={`${player.player_id}-${index}`} style={s.frame}><Text style={[s.caption,{color}]}>{development?tr?'Gelişime Açık Oyuncu':'Development Player':tr?`Öne Çıkan Oyuncu ${index+1}`:`Standout Player ${index+1}`}</Text><View style={s.playerHeader}><ReportPlayerPortrait workspace imageUrl={player.player_image_url} accent={color} size={50}/><View style={{flex:1,gap:6}}><Text style={s.title}>{player.player_name}</Text><Text style={s.caption}>{(tr?['Kaleci','Savunma','Orta Saha','Hücum','Oyuncu']:['Goalkeeper','Defender','Midfielder','Attacker','Player'])[order]}</Text></View></View>
 <TeamReportMetricGrid metrics={[
   {label:tr?'Ort. Puan':'Avg. Rating',value:formatReportNumber(player.average_rating, tr, { minimumFractionDigits: 2 })},
   ...metrics.slice(0,3).map(metric=>({
     label:playerMatchMetricLabel(metric.name,tr?'tr':'en'),
     value:metric.is_percentage ? formatReportPercent(metric.value, tr) : formatReportNumber(metric.value, tr),
   })),
 ]}/>

 </View>;})}
 {!cards.length&&<Text style={s.caption}>{tr?'90 dakikayı aşan oyuncu puanı bulunmuyor.':'No rated player exceeded 90 minutes.'}</Text>}
 {free && featured.length > 1 && <TeamReportLockedDetail tr={tr} kind="standout" onOpenPlans={onOpenPlans}
   titleOverride={tr ? '2. Öne Çıkan Oyuncu' : 'Second Standout Player'}
   messageOverride={tr ? 'Daha fazla oyuncu görmek için PLUS veya PRO’ya geç.' : 'Switch to PLUS or PRO to see more players.'}
 />}
 </>}
 </View></View>;
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {JADE: ACCENT, LINE, MUTED, PANEL, RAIL, TEXT} = colors;

  const s=StyleSheet.create({frame:{padding:13,borderWidth:1,borderColor:LINE,backgroundColor:PANEL,gap:13},hero:{flexDirection:'row',alignItems:'center',gap:13,paddingBottom:13,borderBottomWidth:1,borderBottomColor:LINE},playerHeader:{flexDirection:'row',alignItems:'center',gap:11},logo:{width:50,height:57},title:{fontSize:19,fontWeight:'800',color:TEXT},caption:{fontSize:11,lineHeight:16,fontWeight:'600',color:MUTED},unit:{color:MUTED,fontSize:12,lineHeight:18},feedback:{paddingVertical:30,alignItems:'center',gap:15},tile:{borderWidth:1,borderColor:LINE,padding:10,gap:8,backgroundColor:RAIL}});
  return {ACCENT, s};
});
