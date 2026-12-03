import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { Text,View } from 'react-native';

import type { Team } from '@/services/teamPool';
import ReportPlayerPortrait from './ReportPlayerPortrait';
import TeamReportIdentity from './TeamReportIdentity';
export default function TeamReportHeader({team,matches,tr,accent,showCoach}:{team:Pick<Team,'name'|'logoUrl'> & Partial<Pick<Team,'coachName'|'coachImageUrl'>>;matches:number;tr:boolean;accent?:string;showCoach?:boolean}){
  const themed = useThemedStyles(getModuleTheme);
  const {JADE, PANEL, LINE, MUTED, TEXT} = themed;
  accent ??= JADE;

 return <View style={{borderWidth:1,borderColor:LINE,padding:12,gap:8,backgroundColor:PANEL}}>
  <TeamReportIdentity team={team} accent={accent}/>
  <Text style={{color:MUTED,fontSize:12,fontWeight:'600'}}>{matches} {tr?'seçili maç':'selected matches'}</Text>
  {showCoach && !!team.coachName && <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingTop:11,borderTopWidth:1,borderTopColor:LINE}}>
    <View style={{flex:1,minWidth:0,gap:4}}>
      <Text style={{color:MUTED,fontSize:11,fontWeight:'600'}}>{tr?'Teknik Direktör':'Head Coach'}</Text>
      <Text style={{color:TEXT,fontSize:15,fontWeight:'800'}}>{team.coachName}</Text>
    </View>
    <ReportPlayerPortrait workspace imageUrl={team.coachImageUrl} accent={accent} size={52}/>
  </View>}
 </View>;
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {JADE, PANEL, LINE, MUTED, TEXT} = colors;


  return {JADE, PANEL, LINE, MUTED, TEXT};
});
