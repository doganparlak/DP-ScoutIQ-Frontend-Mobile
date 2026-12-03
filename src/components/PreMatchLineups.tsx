import { formatReportNumber, formatReportPercent } from '@/utils/reportFormat';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { Shield } from 'lucide-react-native';
import React,{ useEffect,useState } from 'react';
import { Image,Pressable,StyleSheet,Text,View } from 'react-native';
import { usePreMatchSection } from './PreMatchReportContext';

import { getPreMatchSquad,type PostMatchCardData,type PreMatchSquadUsage } from '@/services/matchPool';
import ActionSpinner from './ActionSpinner';
import { MatchReportSelector } from './MatchReportPlayerAnalysis';
import ReportPlayerPortrait from './ReportPlayerPortrait';
export default function PreMatchLineups({data,tr,active}:{data:PostMatchCardData;tr:boolean;active:boolean}){
  const themed = useThemedStyles(getModuleTheme);
  const {ACCENT, s, TEXT} = themed;

 const {result,error,loading,onRetry}=usePreMatchSection('squad');
 const [teamId,setTeamId]=useState<number>();
 const [portraitTeams,setPortraitTeams]=useState<PreMatchSquadUsage['teams']>();
 const teams=[...data.teams].sort((a,b)=>Number(a.location!=='home')-Number(b.location!=='home')),team=teams.find(t=>t.id===teamId)||teams[0],accent=ACCENT;
 const savedUsage=result?.teams.find(t=>t.team_id===team?.id);
 useEffect(()=>{if(!active||!result||result.teams.some(group=>group.players.some(player=>!!player.player_image_url)))return;let cancelled=false;getPreMatchSquad(data.fixture.id).then(value=>{if(!cancelled)setPortraitTeams(value.teams);}).catch(()=>{});return()=>{cancelled=true;};},[active,data.fixture.id,result]);
 const freshUsage=portraitTeams?.find(t=>t.team_id===team?.id);
 const usage=freshUsage||savedUsage;
 const order=(p:{position_id?:number;position_name?:string})=>{const n=(p.position_name||'').toLowerCase();return p.position_id===24||/goalkeeper|kaleci/.test(n)?0:p.position_id===25||/defender|back|savunma/.test(n)?1:p.position_id===26||/midfielder|midfield|orta saha/.test(n)?2:p.position_id===27||/attacker|forward|hücum/.test(n)?3:4;};
 const players=[...(usage?.players||[])].sort((a,b)=>order(a)-order(b)||b.starts-a.starts||b.substitute_appearances-a.substitute_appearances||a.player_name.localeCompare(b.player_name));
 return <View style={{gap:15}}><View style={s.frame}><MatchReportSelector workspace tr={tr} label={tr?'Takım Seçimi':'Select Team'} value={team?.name||'—'} options={teams.map(t=>({id:t.id,name:t.name,detail:t.location==='away'?tr?'Deplasman':'Away':tr?'Ev Sahibi':'Home'}))} onSelect={setTeamId} accent={accent}/></View>
 <View style={s.frame}><View style={s.teamHeader}><View style={s.hero}>{team?.image_url?<Image source={{uri:team.image_url}} style={s.logo} resizeMode="contain"/>:<Shield size={40} color={accent}/>}<View style={{flex:1,gap:7}}><Text style={s.title}>{team?.name}</Text><Text style={s.muted}>{tr?'Bu sezon · Son':'This season · Last'} {usage?.sample_size??'—'} {tr?'tamamlanmış maç':'completed matches'}</Text></View></View>
 {team?.coach_name && <View style={s.coachRow}>
   <View style={s.coachText}>
     <Text style={s.muted}>{tr ? 'Teknik Direktör' : 'Head Coach'}</Text>
     <Text style={s.coachName}>{team.coach_name}</Text>
   </View>
   <ReportPlayerPortrait workspace imageUrl={team.coach_image_url} accent={accent} size={48}/>
 </View>}
 </View>
 {loading?<View style={s.feedback}><ActionSpinner size={25} color={accent}/><Text style={s.muted}>{tr?'Kadro kullanımı yükleniyor…':'Loading squad usage…'}</Text></View>:error?<View style={s.feedback}><Text style={s.muted}>{tr?'Kadro verisi yüklenemedi.':'Unable to load squad data.'}</Text><Pressable style={[s.tile,{borderColor:accent}]} onPress={onRetry}><Text style={{color:accent}}>{tr?'Tekrar Dene':'Try Again'}</Text></Pressable></View>:<>
 <Text style={s.title}>{tr?'Kadro Kullanımı':'Squad Usage'}</Text>
 {usage?.summary&&<View style={s.row}><View style={[s.tile,{flex:1}]}><Text style={s.muted}>{tr?'Rotasyon Seviyesi':'Rotation Level'}</Text><Text style={s.title}>{formatReportPercent(usage.summary.rotation_level, tr)}</Text></View><View style={[s.tile,{flex:1}]}><Text style={s.muted}>{tr?'Genel Ort. Puan':'Team Avg. Rating'}</Text><Text style={s.title}>{formatReportNumber(usage.summary.average_rating, tr, { minimumFractionDigits: 2 })}</Text></View></View>}
 {!!usage?.formations?.length&&<><Text style={s.muted}>{tr?'Kullanılan Dizilişler':'Formation Usage'}</Text><View style={s.grid}>{usage.formations.map(f=><View key={f.formation} style={[s.tile,{width:'48%'}]}><Text style={s.title}>{f.formation}</Text><Text style={s.muted}>{f.matches} {tr?'maçta kullanıldı':'matches used'}</Text></View>)}</View></>}
 {players.map((p,i)=><React.Fragment key={p.player_id}>{(i===0||order(players[i-1])!==order(p))&&<Text style={[s.group,{color:accent}]}>{(tr?['Kaleci','Savunma','Orta Saha','Hücum','Oyuncu']:['Goalkeeper','Defender','Midfielder','Attacker','Player'])[order(p)]}</Text>}<View style={s.tile}><View style={s.playerTile}><ReportPlayerPortrait workspace imageUrl={p.player_image_url} accent={accent} size={42}/><View style={{flex:1,gap:8}}><View style={s.row}><Text style={[s.name,{flex:1}]}>{p.player_name}</Text>{p.average_rating!=null&&<Text style={[s.name,{color:accent}]}>{formatReportNumber(p.average_rating, tr, { minimumFractionDigits: 2 })}</Text>}</View><View style={s.row}>{p.last_match_starter&&<Text style={[s.last,s.lastStarter]}>{tr?'Son Maç İlk 11':'Last Match XI'}</Text>}<Text style={s.last}>{tr?'İlk 11':'Starts'}: <Text style={{color:TEXT}}>{p.starts}</Text></Text><Text style={s.last}>{tr?'Yedekten':'Substitute'}: <Text style={{color:TEXT}}>{p.substitute_appearances}</Text></Text></View></View></View></View></React.Fragment>)}
 {!players.length&&<Text style={s.muted}>{tr?'Bu sezon için kadro kullanım verisi bulunmuyor.':'No squad usage available for this season.'}</Text>}
 </>}
 </View></View>;
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {JADE: ACCENT, LINE, MUTED, PANEL, RAIL, TEXT} = colors;

  const s=StyleSheet.create({frame:{padding:14,borderWidth:1,borderColor:LINE,backgroundColor:PANEL,gap:14},teamHeader:{gap:10,paddingBottom:12,borderBottomWidth:1,borderBottomColor:LINE},hero:{flexDirection:'row',alignItems:'center',gap:13},coachRow:{flexDirection:'row',alignItems:'center',gap:12,paddingTop:10,borderTopWidth:1,borderTopColor:LINE},coachText:{flex:1,minWidth:0,gap:4},coachName:{color:TEXT,fontSize:14,fontWeight:'800'},logo:{width:55,height:64},title:{fontSize:17,fontWeight:'800',color:TEXT},muted:{color:MUTED,fontSize:11,lineHeight:16,fontWeight:'600'},row:{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'},playerTile:{flexDirection:'row',alignItems:'center',gap:10},tile:{padding:11,borderWidth:1,borderColor:LINE,gap:9,backgroundColor:RAIL},grid:{flexDirection:'row',flexWrap:'wrap',gap:9},feedback:{paddingVertical:35,alignItems:'center',gap:15},group:{fontSize:12,fontWeight:'800',marginTop:7},name:{fontSize:13,fontWeight:'700',color:TEXT},last:{color:MUTED,fontSize:11,lineHeight:16,paddingHorizontal:4},lastStarter:{color:ACCENT}});
  return {ACCENT, TEXT, s};
});
