import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { useTranslation } from 'react-i18next';
import { Pressable,Text,View } from 'react-native';

import { type RawLeague } from '@/services/leaguePool';
import { localizeFitNarrative } from '@/utils/proFitMetrics';
import ProFitVerdict, { type FitVerdict } from './ProFitVerdict';
import { Badge } from './LeaguePerformanceControls';
import { FitStatsTable } from './ProTeamFitAssessment';
import { getThemed_proStyles as __getThemed_proStyles,type ProPlayerEntry } from './ProWorkspaceControls';
export type ProLeagueFitResult={overall?:string;verdict?:FitVerdict|null;recommendation?:string;categories?:{key:string;text:string;metrics:{metric:string;values:number[]}[]}[];league?:RawLeague;roles?:string[];shootingPerformanceBasis?:'coveredAverage'};
const categories:Record<string,{tr:string;en:string}>={contribution_impact:{tr:'Katkı ve Etki',en:'Contribution & Impact'},goalkeeping:{tr:'Kalecilik',en:'Goalkeeping'},shooting:{tr:'Şut',en:'Shooting'},passing:{tr:'Pas',en:'Passing'},defending:{tr:'Savunma',en:'Defending'},errors_discipline:{tr:'Hatalar ve Disiplin',en:'Errors & Discipline'}};
export default function ProLeagueFitAssessment({onChangeTarget,player,result,targetName}:{onChangeTarget?:()=>void;player:ProPlayerEntry['player'];result:ProLeagueFitResult;targetName:string}){
  const themed = useThemedStyles(getModuleTheme);
  const {ACCENT, proStyles, TEXT, MUTED, LINE, CARD, BLUE} = themed;

 const {i18n}=useTranslation(),tr=i18n.language.startsWith('tr');const league=result.league?.content||{},name=String(league.league_name||targetName),average=tr?'Rol Bazlı Lig Ortalaması':'Positional League Average';
 const identity=(label:string,url:string|undefined,person:boolean,color:string)=><View style={{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:8}}><Badge url={url} player={person} size={42}/><Text style={{flex:1,minWidth:0,color,fontSize:13,fontWeight:'700'}}>{label}</Text></View>;
 const identities=()=> <View style={{flexDirection:'row',gap:12}}>{identity(player.name,player.meta?.imageUrl,true,ACCENT)}{identity(name,league.image_url||league.league_image_path,false,BLUE)}</View>;
 const heading=(title:string)=><View style={proStyles.heading}><Text style={[proStyles.title,{flex:1,minWidth:0}]}>{title}</Text></View>;
 const perspective=(text:string)=><View style={{gap:6,minWidth:0,padding:10,backgroundColor:CARD,borderLeftWidth:2,borderLeftColor:ACCENT}}><View style={{flexDirection:'row',alignItems:'center',gap:7}}><Text style={{color:ACCENT,fontSize:13,fontWeight:'700'}}>ScoutWise {tr?'Perspektifi':'Perspective'}</Text></View><Text style={{color:TEXT,fontSize:14,lineHeight:22,alignSelf:'stretch',flexShrink:0}}>{localizeFitNarrative(text,tr)}</Text></View>;
 return <View style={{gap:16,minWidth:0}}><View style={proStyles.frame}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}>{heading(tr?'Hedef Lig':'Target League')}{onChangeTarget&&<Pressable accessibilityRole='link' onPress={onChangeTarget} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:ACCENT,fontSize:13,fontWeight:'600'}}>{tr?'Hedefi Değiştir':'Change Target'}</Text></Pressable>}</View>{identity(name,league.image_url||league.league_image_path,false,TEXT)}<Text style={proStyles.hint}>{String(league.league_country_name||'')}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{[[tr?'Oyuncu':'Players',league.player_count],[tr?'Takım':'Teams',league.team_count],[tr?'Ortalama Yaş':'Average Age',league.age]].map(([label,value])=><View key={String(label)} style={{flex:1,minWidth:75,padding:10,borderWidth:1,borderColor:LINE,gap:4}}><Text style={{color:MUTED,fontSize:10}}>{String(label)}</Text><Text style={{color:TEXT,fontSize:16,fontWeight:'700'}}>{value==null?'':String(value)}</Text></View>)}</View>{!!result.roles?.length&&<Text style={proStyles.hint}>{tr?'Karşılaştırılan Roller':'Compared Roles'}: {result.roles.join(' · ')}</Text>}</View>{!!result.overall&&<View style={proStyles.frame}>{heading(tr?'Genel Değerlendirme':'Overall Assessment')}{identities()}<ProFitVerdict verdict={result.verdict}/>{perspective(result.overall)}</View>}{result.categories?.map(category=>{const config=categories[category.key];if(!config)return null;const evidence=category.metrics.flatMap(metric=>{const unit=metric.metric==='Shooting Performance'&&result.shootingPerformanceBasis?'coveredAverage':/%|percentage/i.test(metric.metric)?'percent':/rating|performance|captain/i.test(metric.metric)?'value':'per90';return [{metric:metric.metric,value:metric.values[0],subject:player.name,unit},{metric:metric.metric,value:metric.values[1],subject:average,unit}];});return <View key={category.key} style={proStyles.frame}>{heading(tr?config.tr:config.en)}{perspective(category.text)}<FitStatsTable evidence={evidence} subjects={[player.name,average]} tr={tr}/></View>;})}{!!result.recommendation&&<View style={proStyles.frame}>{heading(tr?'Kullanım Önerisi':'Usage Recommendation')}{identities()}{perspective(result.recommendation)}</View>}</View>;
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {CARD, JADE: ACCENT, LINE, MUTED, TEXT} = colors;
  const BLUE = colors.mode === 'light' ? '#225C95' : '#86AACC';
  const proStyles = __getThemed_proStyles(colors);

  return {ACCENT, LINE, MUTED, TEXT, CARD, BLUE, proStyles};
});
