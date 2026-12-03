import InlineBannerSlot from '@/ads/InlineBannerSlot';
import BannerAdFreePrompt from '@/components/BannerAdFreePrompt';
import { getMe } from '@/services/api';
import { useWorkspaceActionAd } from '@/ads/useWorkspaceActionAd';
import { Action,Status } from '@/components/LeaguePerformanceControls';
import PortfolioCardModal from '@/components/PortfolioCardModal';
import PortfolioFilters from '@/components/PortfolioFilters';
import PortfolioSelectionField from '@/components/PortfolioSelectionField';
import SavedTeamReportModal from '@/components/SavedTeamReportModal';
import WorkspaceSourceActions from '@/components/WorkspaceSourceActions';
import TeamProfileCard from '@/components/TeamProfileCard';
import { TutorialPageGuide, useTutorial } from '@/components/Tutorial';
import type { TeamFilters } from '@/services/teamPool';
import { deleteFavoriteTeam,EMPTY_TEAM_PORTFOLIO_FILTERS,filterFavoriteTeams,getFavoriteTeams,type FavoriteTeam } from '@/services/teamPortfolio';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { comparisonSourceShortLabel } from '@/utils/comparisonSourceLabel';
import { portfolioViewportHeight } from '@/utils/portfolioLayout';
import { shortCountry,shortPlayer } from '@/utils/seasonTableLabels';
import { useFocusEffect,useIsFocused,useNavigation } from '@react-navigation/native';
import { Shield,Trash2 } from 'lucide-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator,Alert,Pressable,ScrollView,StyleSheet,Text,useWindowDimensions,View } from 'react-native';


export default function TeamPortfolioScreen() {
  const themed = useThemedStyles(getModuleTheme);
  const {BG, styles, DANGER, MUTED, ACCENT, TEXT, table} = themed;

  const {i18n}=useTranslation(), tr=i18n.language.startsWith('tr');
  const nav=useNavigation<any>(), focused=useIsFocused(), ads=useWorkspaceActionAd();
  const tutorial = useTutorial();
  const [isFree, setIsFree] = React.useState(false);
  const [bannerPrompt, setBannerPrompt] = React.useState(false);
  useFocusEffect(React.useCallback(() => {
    let active = true;
    getMe().then(me => {
      if (active) setIsFree(me.plan === "Free");
    }).catch(() => {});
    return () => {
      active = false;
      setIsFree(false);
      setBannerPrompt(false);
    };
  }, []));
  const {width,height,fontScale}=useWindowDimensions();
  const pageScroll=React.useRef<ScrollView>(null);
  const mounted=React.useRef(true), operation=React.useRef(false), version=React.useRef(0);
  const [rows,setRows]=React.useState<FavoriteTeam[]>([]);
  const [filters,setFilters]=React.useState<TeamFilters>(EMPTY_TEAM_PORTFOLIO_FILTERS);
  const [loading,setLoading]=React.useState(true), [error,setError]=React.useState(''), [retry,setRetry]=React.useState(0);
  const [filterTeamId,setFilterTeamId]=React.useState('');
  const [selected,setSelected]=React.useState<FavoriteTeam|null>(null), [cardOpen,setCardOpen]=React.useState(false);
  const [deleting,setDeleting]=React.useState(''), [reportId,setReportId]=React.useState('');
  React.useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;version.current++;};},[]);
  useFocusEffect(React.useCallback(()=>{
    let alive=true;const request=++version.current;
    setLoading(true);setError('');
    getFavoriteTeams().then(value=>{if(alive&&request===version.current)setRows(value);}).catch(reason=>{if(alive&&request===version.current)setError(reason instanceof Error?reason.message:String(reason));}).finally(()=>{if(alive&&request===version.current)setLoading(false);});
    return()=>{alive=false;setCardOpen(false);setReportId('');};
  },[retry]));
  const visible=filterFavoriteTeams(rows,filters).filter(row=>!filterTeamId || row.team.id===filterTeamId);
  const leagueChoices=Array.from(new Map(rows.filter(row=>row.team.league).map(({team})=>[
    JSON.stringify([team.country,team.league]), {key:JSON.stringify([team.country,team.league]),name:`${team.country || '—'} | ${team.league}`,country:team.country,league:team.league},
  ])).values()).sort((a,b)=>a.name.localeCompare(b.name));
  const teamChoices=Array.from(new Map(rows.filter(({team})=>!filters.league || (team.league===filters.league && team.country===filters.country)).map(({team})=>[team.id,{key:team.id,name:team.name}])).values()).sort((a,b)=>a.name.localeCompare(b.name));
  function clearFilters(){setFilters(EMPTY_TEAM_PORTFOLIO_FILTERS);setFilterTeamId('');}

  const labels=tr?['Takım Adı','Ülke','Lig','Teknik D.']:['Team Name','Country','League','Coach'];
  const flexes=[2,.9,.8,1.3], deleteWidth=42*Math.max(1,fontScale);
  const tableWidth=Math.max(width-66,310*Math.max(1,fontScale));
  function confirmDelete(row:FavoriteTeam){
    Alert.alert(tr?'Takımı sil':'Remove Team',tr?`${row.team.name} portföyden silinsin mi? Kayıtlı raporların korunur.`:`Remove ${row.team.name} from your portfolio? Saved reports are kept.`,[
      {text:tr?'İptal':'Cancel',style:'cancel'},
      {text:tr?'Sil':'Delete',style:'destructive',onPress:()=>{void remove(row);}},
    ]);
  }
  async function remove(row:FavoriteTeam){
    if(operation.current)return;operation.current=true;setDeleting(row.favoriteId);
    try{await deleteFavoriteTeam(row.favoriteId);if(mounted.current){setRows(current=>current.filter(item=>item.favoriteId!==row.favoriteId));clearFilters();if(selected?.favoriteId===row.favoriteId){setSelected(null);setCardOpen(false);}}}
    catch(reason){if(mounted.current)Alert.alert(tr?'Takım silinemedi':'Could not remove team',reason instanceof Error?reason.message:String(reason));}
    finally{operation.current=false;if(mounted.current)setDeleting('');}
  }
  async function openReport(){
    if(!selected?.latestReportId||operation.current)return;
    const id=selected.latestReportId;operation.current=true;setCardOpen(false);
    await new Promise<void>(resolve=>setTimeout(resolve,350));
    try{await ads.run('teamAnalysisReport',()=>{if(mounted.current)setReportId(id);});}
    catch(reason){if(mounted.current){setCardOpen(true);Alert.alert(tr?'Rapor açılamadı':'Could not open report',reason instanceof Error?reason.message:String(reason));}}
    finally{operation.current=false;}
  }
  function closeReport(){setReportId('');setTimeout(()=>{if(mounted.current)setCardOpen(true);},350);}
  const showBanner = focused && isFree && !tutorial.active;
  return <ScrollView ref={pageScroll} style={{flex:1,backgroundColor:BG}} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    <PortfolioFilters active={Boolean(filterTeamId || filters.league)} onClear={clearFilters}>
      <View style={styles.twoCol}>
        <PortfolioSelectionField
          testID="team-portfolio-filter-team" label={tr ? 'Takım' : 'Team'}
          placeholder={tr ? 'Takım seç' : 'Select team'} options={teamChoices}
          disabled={loading} single value={filterTeamId ? [filterTeamId] : []}
          onChange={([key]) => {
            setFilterTeamId(key ?? '');
            setFilters(current => ({ ...current, team: teamChoices.find(option => option.key === key)?.name ?? '' }));
          }}
        />
        <PortfolioSelectionField
          testID="team-portfolio-filter-league" label={tr ? 'Lig' : 'League'}
          placeholder={tr ? 'Lig seç' : 'Select league'} options={leagueChoices}
          disabled={loading} single value={filters.league ? [JSON.stringify([filters.country, filters.league])] : []}
          onChange={([key]) => {
            const league = leagueChoices.find(option => option.key === key);
            if (!league) { clearFilters(); return; }
            setFilters({ team: '', country: league.country, league: league.league });
            setFilterTeamId('');
          }}
        />
      </View>
    </PortfolioFilters>
    {[0, 1].map(frame => <TutorialPageGuide key={frame} page="teamPortfolio" frame={frame} onShow={y => pageScroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true })} />)}
    {showBanner && <InlineBannerSlot canLoad tr={tr} onClose={() => setBannerPrompt(true)} />}
    <View style={styles.frame}>
      <View style={styles.listHeading}>
        <Text style={styles.frameTitle}>{tr ? 'Kayıtlı takımlar' : 'Saved teams'}</Text>
        <Pressable accessibilityRole="button" disabled={loading || !!deleting}
          onPress={() => setRetry(value => value + 1)} style={styles.refresh}>
          <Text style={styles.hint}>{tr ? 'Yenile' : 'Refresh'}</Text>
        </Pressable>
      </View>
      {error?<View style={{gap:10}}><Text style={{color:DANGER}}>{error}</Text><Action label={tr?'Tekrar dene':'Retry'} onPress={()=>setRetry(value=>value+1)}/></View>:loading?<ActivityIndicator color={ACCENT} style={{padding:24}}/>:visible.length?<ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={tableWidth>width-66}>
        <View style={[table.table,{width:tableWidth}]}><View style={[table.row,table.header,{marginRight:5}]}>{labels.map((label,i)=><Text key={label} style={[table.cell,table.headerText,i===0&&table.nameCell,{flex:flexes[i]}]}>{label}</Text>)}<View style={{width:deleteWidth}} /></View>
        <ScrollView nestedScrollEnabled bounces={false} style={{maxHeight:portfolioViewportHeight(height)}} contentContainerStyle={{paddingRight:5}}>
        {visible.map(row=><View key={row.favoriteId} style={[table.row,{alignItems:'stretch'},selected?.favoriteId===row.favoriteId&&table.selected]}>
          <Pressable testID="portfolio-team-preview" accessibilityRole="button" accessibilityState={{selected:selected?.favoriteId===row.favoriteId}} accessibilityLabel={`${row.team.name}, ${row.team.country}, ${row.team.league}, ${row.team.coachName}${row.latestReportId?(tr?', Rapor mevcut':', Report available'):''}`} onPress={()=>{setSelected(row);setCardOpen(true);}} style={({pressed})=>[{flex:1,flexDirection:'row',alignItems:'center'},pressed&&table.pressed]}>
            <View style={{flex:flexes[0],paddingVertical:10}}><Text numberOfLines={2} style={[styles.teamName,table.nameCell]}>{row.team.name}</Text></View>
            {[shortCountry(row.team.country),comparisonSourceShortLabel({competition:row.team.league,team:''}),shortPlayer(row.team.coachName)].map((value,i)=><Text key={i} numberOfLines={2} style={[table.cell,{flex:flexes[i+1]}]}>{value}</Text>)}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`${row.team.name}, ${tr?'Sil':'Delete'}`} disabled={!!deleting} onPress={()=>confirmDelete(row)} style={{width:deleteWidth,minHeight:48,alignItems:'center',justifyContent:'center'}}>{deleting===row.favoriteId?<ActivityIndicator color={DANGER}/>:<Trash2 size={16} color={styles.hint.color}/>}</Pressable>
        </View>)}</ScrollView></View>
      </ScrollView>:rows.length?<Status text={tr?'Filtrelere uyan takım yok.':'No teams match these filters.'}/>:<View style={{gap:16}}>
        <Text style={{color:MUTED,fontSize:14,lineHeight:21}}>{tr?'Takımları keşfet, takip etmek istediklerini portföyüne ekle.':'Discover teams and add the ones you want to follow to your portfolio.'}</Text>
        <WorkspaceSourceActions plain sources={[{label:tr?'Takım Havuzu':'Team Pool',Icon:Shield,onPress:()=>nav.navigate('TeamPool')}]}/>
      </View>}
    </View>
    {focused && cardOpen && selected && !reportId && (
      <PortfolioCardModal title={tr ? 'Takım Kartı' : 'Team Card'} onClose={() => setCardOpen(false)}>
        <TeamProfileCard portfolio team={selected.team} tr={tr}
          onOpenReport={selected.latestReportId ? () => void openReport() : undefined}
          reportBusy={ads.busy}
          onFixtures={() => { setCardOpen(false); setTimeout(() => nav.navigate('MatchPool', { fixtureTeam: selected.team, fixtureRequest: Date.now() }), 350); }}
          onAnalyze={() => { setCardOpen(false); setTimeout(() => nav.navigate('TeamAnalysis', { team: selected.team }), 350); }}
        />
      </PortfolioCardModal>
    )}
    <BannerAdFreePrompt visible={showBanner && bannerPrompt} tr={tr} onClose={() => setBannerPrompt(false)} />
    {ads.fallback}
    {focused&&reportId&&<SavedTeamReportModal reportId={reportId} tr={tr} onClose={closeReport} onOpenPlans={()=>{setReportId('');setCardOpen(false);setTimeout(()=>nav.navigate('Profile',{screen:'ManagePlan'}),350);}}/>}
  </ScrollView>;
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {ACCENT, BG, CARD, DANGER, JADE, LINE, MUTED, PANEL, SELECTED, TABLE_HEADER, TEXT, themeColor} = colors;

  const styles=StyleSheet.create({
    listHeading:{flexDirection:'row',alignItems:'center',gap:8},
    refresh:{minHeight:44,justifyContent:'center',paddingHorizontal:6},
    twoCol:{flexDirection:'row',gap:10},
    page:{padding:16,gap:16,paddingBottom:40},frame:{padding:16,borderWidth:1,borderColor:LINE,backgroundColor:PANEL},frameTitle:{flex:1,color:TEXT,fontSize:18,fontWeight:'700',letterSpacing:-.25},hint:{color:MUTED,fontSize:13,fontWeight:'600'},teamName:{color:TEXT,fontSize:13,fontWeight:'600'}});

  const table=StyleSheet.create({
  table:{marginTop:10,borderTopWidth:1,borderBottomWidth:1,borderColor:LINE},
  row:{flexDirection:'row',alignItems:'center',minHeight:52,borderBottomWidth:1,borderColor:LINE,backgroundColor:PANEL,paddingHorizontal:4,overflow:'hidden'},
  header:{backgroundColor:TABLE_HEADER},
  selected:{borderColor:JADE,backgroundColor:SELECTED},
  pressed:{transform:[{scale:.992}],backgroundColor:themeColor('rgba(22,163,74,.12)', 'surface')},
  cell:{minWidth:0,paddingVertical:10,paddingHorizontal:2,textAlign:'center',color:TEXT,fontSize:11.5},
  nameCell:{textAlign:'left',paddingLeft:8,paddingRight:4},
  headerText:{color:MUTED,fontSize:11,lineHeight:14,fontWeight:'600'},
});
  return {ACCENT, BG, CARD, DANGER, LINE, MUTED, PANEL, TEXT, styles, table, themeColor};
});
