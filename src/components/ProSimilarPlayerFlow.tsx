import { useWorkspaceActionAd } from '@/ads/useWorkspaceActionAd';
import { ContractDateFilter,ContractStatusFilter } from '@/components/ContractFilters';
import { Badge,SelectField,Selector,Status } from '@/components/LeaguePerformanceControls';
import LeaguePlayerCardModal from '@/components/LeaguePlayerCardModal';
import SimilarPlayersUpgradeModal from '@/components/SimilarPlayersUpgradeModal';
import { ProGuidedScrollView,TutorialPageGuide } from '@/components/Tutorial';
import { getMe,getPlayerPoolOptions,type PlayerPoolFilterOptions } from '@/services/api';
import { emptySimilarFilters,findSimilarPlayers,getSimilarEligibility,nextSimilarCount,similarFiltersValid,similarMoreAction,similarResultLimit,type SimilarFilters,type SimilarMatch,type SimilarReference } from '@/services/similarPlayers';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { PLAYER_CARD_PROFILE_GAP } from '@/utils/playerCardActions';
import { useFocusEffect,useIsFocused,useNavigation } from '@react-navigation/native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator,Alert,Pressable,ScrollView,StyleSheet,Text,TextInput,useWindowDimensions,View } from 'react-native';
import PlayerCard from './PlayerCard';
import PortfolioFilters from './PortfolioFilters';
import ProSaveReportActions from './ProSaveReportActions';
import { ProButton,ProTrialHint } from './ProWorkspaceControls';


function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  const { s } = useThemedStyles(getModuleTheme);
  return (
    <View style={s.frame}>
      <View style={s.heading}><Text accessibilityRole="header" style={s.title}>{title}</Text></View>
      <View style={s.body}>{children}</View>
    </View>
  );
}
export default function ProSimilarPlayerFlow({guideActive=true,trial=false,reference,cache,onInspect,onCheckFit,onSimilar,onDirectSearch,onBusyChange}:{guideActive?:boolean;trial?:boolean;reference:SimilarReference;cache:Map<string,any>;onInspect:(entry:SimilarReference)=>void;onCheckFit:(entry:SimilarReference)=>void;onSimilar:(entry:SimilarReference)=>void;onDirectSearch:()=>void;onBusyChange:(busy:boolean)=>void}){
  const themed = useThemedStyles(getModuleTheme);
  const {BG, s, ACCENT, DANGER, MUTED} = themed;

  const saved=cache.get(reference.id);
  const {t,i18n}=useTranslation(),tr=i18n.language.startsWith('tr'),focused=useIsFocused();
  const {width,fontScale}=useWindowDimensions(),pairColumns=(width-66)/Math.max(1,fontScale)>=240;
  const nav=useNavigation<any>(),ads=useWorkspaceActionAd();
  const revealNewRows=React.useRef(false);
  const scroll=React.useRef<ScrollView>(null),mounted=React.useRef(true),epoch=React.useRef(0),searchLock=React.useRef(false);
  const [eligibility,setEligibility]=React.useState<'idle'|'checking'|'eligible'|'insufficient'|'error'>('idle');
  const [filters,setFilters]=React.useState<SimilarFilters>(saved?.filters||emptySimilarFilters()),[minAge,setMinAge]=React.useState<string>(saved?.minAge||''),[maxAge,setMaxAge]=React.useState<string>(saved?.maxAge||'');
  const [options,setOptions]=React.useState<PlayerPoolFilterOptions|null>(null),[optionsError,setOptionsError]=React.useState(false),[optionsRetry,setOptionsRetry]=React.useState(0),[selector,setSelector]=React.useState<'nationality'|'league'|null>(null);
  const [results,setResults]=React.useState<SimilarMatch[]|null>(saved?.results??null),[visibleCount,setVisibleCount]=React.useState<number>(saved?.visibleCount||3),[limit,setLimit]=React.useState(3),[loading,setLoading]=React.useState(false),[error,setError]=React.useState(''),[searchedKey,setSearchedKey]=React.useState<string>(saved?.searchedKey||''),[card,setCard]=React.useState<SimilarReference|null>(null);
  const [upgrade,setUpgrade]=React.useState<'plus'|'pro'|'done'|null>(null);
  React.useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;epoch.current++;};},[]);
  useFocusEffect(React.useCallback(()=>{let active=true;getMe().then(me=>{if(active){const cap=similarResultLimit(me.plan);setLimit(cap);setResults(rows=>rows?rows.slice(0,cap):null);setVisibleCount(count=>Math.min(count,cap));}}).catch(()=>{});return()=>{active=false;epoch.current++;setCard(null);setUpgrade(null);};},[]));
  React.useEffect(()=>{if(!reference)return;let active=true;setOptionsError(false);getPlayerPoolOptions().then(value=>{if(active)setOptions(value);}).catch(()=>{if(active)setOptionsError(true);});return()=>{active=false;};},[optionsRetry,!!reference]);
  React.useEffect(()=>{if(!reference||!focused)return;let alive=true;setEligibility('checking');getSimilarEligibility(reference.id).then(value=>{if(alive)setEligibility(value.eligible?'eligible':'insufficient');}).catch(()=>{if(alive)setEligibility('error');});return()=>{alive=false;};},[reference?.id,focused,optionsRetry]);
  React.useEffect(()=>{cache.set(reference.id,{filters,minAge,maxAge,results,visibleCount,searchedKey});},[cache,reference.id,filters,minAge,maxAge,results,visibleCount,searchedKey]);
  React.useEffect(()=>{onBusyChange(loading||ads.busy);return()=>onBusyChange(false);},[loading,ads.busy,onBusyChange]);
  const criteria:SimilarFilters={...filters,minAge:minAge.trim()?Number(minAge):undefined,maxAge:maxAge.trim()?Number(maxAge):undefined};
  const criteriaValid=similarFiltersValid(criteria)&&(!minAge||/^\d+$/.test(minAge))&&(!maxAge||/^\d+$/.test(maxAge));
  const currentKey=JSON.stringify([reference?.id,criteria]);
  async function search(){
    if(!reference||eligibility!=='eligible'||!criteriaValid||searchLock.current)return;
    searchLock.current=true;setLoading(true);setError('');const version=++epoch.current,source=reference.id,input=criteria,key=currentKey;
    try{await ads.run('similarPlayersSearch',async()=>{const value=await findSimilarPlayers(source,input);if(mounted.current&&version===epoch.current){setResults(value.rows);setLimit(value.limit);setVisibleCount(3);setSearchedKey(key);}});}
    catch(reason){if(mounted.current&&version===epoch.current){const message=reason instanceof Error?reason.message:String(reason);setError(message.includes('similarity_source_insufficient')?(tr?'Bu oyuncu için güvenilir benzerlik analizi yapmaya yetecek veri yok.':'This player does not have enough data for reliable similarity analysis.'):(tr?'Benzer oyuncular yüklenemedi. Lütfen tekrar dene.':'Similar players could not be loaded. Please try again.'));}}
    finally{searchLock.current=false;if(mounted.current)setLoading(false);}
  }
  function showMore(){const action=similarMoreAction(limit,shown.length,results?.length||0);if(action==='more'){revealNewRows.current=true;setVisibleCount(count=>nextSimilarCount(count,Math.min(results?.length||0,limit)));}else if(action==='plus'||action==='pro')setUpgrade(action);else setUpgrade('done');}
  function reset(){setFilters(emptySimilarFilters());setMinAge('');setMaxAge('');}
  function toggleOption(value:string){if(!selector)return;setFilters(current=>{const values=current[selector];if(!values.includes(value)&&values.length>=50){Alert.alert(tr?'Seçim sınırı':'Selection limit',tr?'En fazla 50 seçenek seçebilirsin.':'Select up to 50 options.');return current;}return {...current,[selector]:value?(values.includes(value)?values.filter(v=>v!==value):[...values,value]):[]};});}
  const shown=(results||[]).slice(0,Math.min(visibleCount,limit));
  const filterBusy = loading || ads.busy;
  const advancedCount = [filters.contractStatus, filters.contractEndDate, filters.loanEndDate].filter(Boolean).length;
  const filterLayout = pairColumns ? s.filterPair : s.bodyStack;
  return <ProGuidedScrollView onContentSizeChange={()=>{if(revealNewRows.current){revealNewRows.current=false;scroll.current?.scrollToEnd({animated:true});}}} ref={scroll} style={{flex:1,backgroundColor:BG}} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
    <TutorialPageGuide page='proSimilar' frame={0} enabled={guideActive} />
    <Frame title={tr ? 'Referans Oyuncu' : 'Reference Player'}>
      <LeaguePlayerCardModal inline workspace proMode initialEntry={reference} actionsDisabled={loading || ads.busy}
        onClose={() => {}} renderPlayerCard={card => (
          <View style={s.reference}>
            <View style={s.row}>
              <Badge player url={reference.player.meta?.imageUrl} size={44} />
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <Text style={s.name}>{reference.player.name}</Text>
                <Text style={s.caption}>{[reference.player.meta?.team, reference.player.meta?.nationality].filter(Boolean).join(' · ')}</Text>
              </View>
            </View>
            <View style={s.referenceActions}><ProSaveReportActions card={card}/></View>
          </View>
        )} />
      {eligibility === 'checking' && <Status workspace busy text={tr ? 'Oyuncunun veri yeterliliği kontrol ediliyor…' : 'Checking player data…'}/>}
      {eligibility === 'insufficient' && <>
        <Status workspace text={tr ? 'Bu oyuncu için güvenilir benzerlik analizine yetecek veri yok. Doğrudan Arama ile başka bir oyuncu seç.' : 'This player has too little data for a reliable similarity analysis. Choose another player in Direct Search.'}/>
        <ProButton label={tr ? 'Doğrudan Arama' : 'Direct Search'} onPress={onDirectSearch}/>
      </>}
      {eligibility === 'error' && <ProButton label={tr ? 'Veri kontrolünü tekrar dene' : 'Retry data check'} onPress={() => setOptionsRetry(value => value + 1)}/>}
    </Frame>
    <TutorialPageGuide page='proSimilar' frame={1} enabled={guideActive} />
    {eligibility==='eligible'&&<>
    <PortfolioFilters title={t('similarPlayersFiltersTitle')}
      active={Boolean(filters.nationality.length || filters.league.length || minAge || maxAge || advancedCount)}
      clearDisabled={filterBusy} onClear={reset} advancedCount={advancedCount} advancedTestID="pro-similar-advanced"
      advanced={<>
        <ContractStatusFilter aligned value={filters.contractStatus} disabled={filterBusy}
          onChange={value => setFilters(current => ({ ...current, contractStatus: value, loanEndDate: value === 'permanent' ? '' : current.loanEndDate }))} />
        <View style={filterLayout}>
          <View style={pairColumns && s.filterCell}><ContractDateFilter aligned testID="pro-similar-contract-expiry"
            label={tr ? 'Bonservis bitişi' : 'Contract expiry'} disabled={filterBusy} value={filters.contractEndDate}
            onChange={value => setFilters(current => ({ ...current, contractEndDate: value }))} /></View>
          <View style={pairColumns && s.filterCell}><ContractDateFilter aligned testID="pro-similar-loan-expiry"
            label={tr ? 'Kiralık bitişi' : 'Loan expiry'} disabled={filterBusy || filters.contractStatus === 'permanent'} value={filters.loanEndDate}
            onChange={value => setFilters(current => ({ ...current, loanEndDate: value }))} /></View>
        </View>
      </>}
      footer={<ProButton testID="pro-similar-search" primary
        label={loading ? (tr ? 'Benzer oyuncular aranıyor…' : 'Finding similar players…') : (tr ? 'Benzer Oyuncuları Bul' : 'Find Similar Players')}
        disabled={!criteriaValid || filterBusy} onPress={() => void search()} />}>
      <View style={filterLayout}>
        <View style={pairColumns && s.filterCell}><SelectField workspace compact label={tr ? 'Ülke / Uyruk' : 'Country / Nationality'} disabled={filterBusy}
          value={filters.nationality[0] || (tr ? 'Tümü' : 'All')} additionalCount={Math.max(0, filters.nationality.length - 1)}
          onPress={() => setSelector('nationality')} /></View>
        <View style={pairColumns && s.filterCell}><SelectField workspace compact label={tr ? 'Lig' : 'League'} disabled={filterBusy}
          value={filters.league[0] || (tr ? 'Tümü' : 'All')} additionalCount={Math.max(0, filters.league.length - 1)}
          onPress={() => setSelector('league')} /></View>
      </View>
      <View style={s.bodyStack}>
        <Text style={s.caption}>{tr ? 'Yaş' : 'Age'}</Text>
        <View style={s.range}>
          <TextInput accessibilityLabel={tr ? 'Minimum yaş' : 'Minimum age'} keyboardType="number-pad" value={minAge}
            onChangeText={setMinAge} placeholder="Min" placeholderTextColor={MUTED} editable={!filterBusy} style={s.input} maxLength={2} />
          <TextInput accessibilityLabel={tr ? 'Maksimum yaş' : 'Maximum age'} keyboardType="number-pad" value={maxAge}
            onChangeText={setMaxAge} placeholder={tr ? 'Maks' : 'Max'} placeholderTextColor={MUTED} editable={!filterBusy} style={s.input} maxLength={2} />
        </View>
      </View>
      {!criteriaValid && <Text style={{ color: DANGER, fontSize: 12 }}>{tr ? 'Yaş aralığı 14–60 olmalı ve minimum yaş maksimumu geçmemeli.' : 'Use ages from 14 to 60, with the minimum no greater than the maximum.'}</Text>}
      {optionsError && <ProButton label={tr ? 'Filtre seçeneklerini yeniden yükle' : 'Reload filter options'} disabled={filterBusy} onPress={() => setOptionsRetry(value => value + 1)} />}
      {results && currentKey !== searchedKey && <Text style={s.caption}>{tr ? 'Mevcut sonuçlar önceki aramaya ait.' : 'These results are from the previous search.'}</Text>}
    </PortfolioFilters>
    {(results!==null||loading||!!error)&&<Frame title={t('similarPlayersResultsTitle')}>
      <View style={{gap:12}}>
      {!!error&&<View style={{gap:10}}><Text style={{color:DANGER}}>{error}</Text><ProButton label={tr?'Tekrar Dene':'Retry'} disabled={loading} onPress={()=>void search()}/></View>}
      {!!shown.length&&<ProTrialHint trial={trial} action={tr?'İncele':'Inspect'}/>}
      {loading?<ActivityIndicator color={ACCENT} style={{padding:24}}/>:results===null?<Status workspace text={tr?'Referans oyuncunu seçip Benzer Oyuncuları Bul butonuna bas.':'Choose your reference and press Find Similar Players.'}/>:shown.length?<View style={{gap:12}}>{shown.map(match=><View key={match.entry.id} style={s.result} testID="pro-similar-result"><View style={s.resultScore}><View style={{flex:1}}><Text style={s.score}>%{match.similarity} {tr?'Benzerlik':'Similarity'}</Text><Text style={s.caption}>{tr?'Ortak Veri Kapsamı':'Shared Data Coverage'}: %{match.coverage}</Text></View></View><LeaguePlayerCardModal inline workspace proMode initialEntry={match.entry} actionsDisabled={loading||ads.busy} onClose={()=>{}} renderPlayerCard={card=><View style={{width:'100%',minWidth:0,gap:PLAYER_CARD_PROFILE_GAP}}><View style={{flexDirection:'row',alignItems:'stretch',gap:6}}><View style={{flex:1,minWidth:0}}><ProButton toolbar label={tr?'İncele':'Inspect'} onPress={()=>onInspect(match.entry)} disabled={loading||ads.busy}/></View><ProSaveReportActions card={card}/><View style={{flex:1,minWidth:0}}><ProButton toolbar label={tr?'Benzeri':'Similar'} onPress={()=>onSimilar(match.entry)} disabled={loading||ads.busy}/></View></View><PlayerCard portfolio player={match.entry.player} hideActions hideScores/></View>}/></View>)}</View>:<Status workspace text={tr?'Bu kriterlere ve veri koşullarına uyan benzer oyuncu bulunamadı. Filtrelerini genişletip tekrar dene.':'No similar players meet these criteria and data requirements. Broaden your filters and try again.'}/>}
      {results&&shown.length>0&&<Text accessibilityLiveRegion="polite" style={[s.caption,{color:ACCENT,textAlign:'center',fontWeight:'700'}]}>{tr?`Gösterilen Oyuncular: ${shown.length} / ${Math.min(results.length,limit)}`:`Players Shown: ${shown.length} / ${Math.min(results.length,limit)}`}</Text>}
      <ProButton label={tr?'3 Oyuncu Daha Göster':'Show 3 More Players'} disabled={loading||ads.busy||results===null} onPress={showMore}/></View>
    </Frame>}
    </>}
    {selector&&<Selector workspace tr={tr} title={selector==='nationality'?(tr?'Ülke / Uyruk Seç':'Select Nationality'):(tr?'Lig Seç':'Select League')} options={[{key:'',label:tr?'Tümü / Seçimi temizle':'All / Clear selection'},...(selector==='nationality'?options?.nationalities||[]:options?.leagues||[]).map(value=>({key:value,label:`${filters[selector].includes(value)?'✓ ':''}${value}`}))]} selected="" selectedKeys={filters[selector]} searchPlaceholder={tr?'Seçeneklerde ara…':'Search options…'} onSelect={toggleOption} onClose={()=>setSelector(null)}/>}
    {focused&&upgrade&&<SimilarPlayersUpgradeModal required={upgrade} tr={tr} onClose={()=>setUpgrade(null)}/>}
    {ads.fallback}
  </ProGuidedScrollView>;
}


const getModuleTheme = createThemedStyles(({ BG, CARD, CONTROL_LINE, DANGER, JADE: ACCENT, LINE, MUTED, PANEL, RAIL, TEXT }) => ({
  BG, ACCENT, DANGER, MUTED,
  s: StyleSheet.create({
    page: { padding: 14, gap: 12, paddingBottom: 36, width: '100%', maxWidth: 720, alignSelf: 'center' },
    frame: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    heading: { paddingHorizontal: 12, paddingVertical: 12, backgroundColor: RAIL, borderBottomWidth: 1, borderColor: LINE },
    title: { color: TEXT, fontSize: 15, fontWeight: '600' },
    body: { gap: 10, padding: 12 },
    bodyStack: { gap: 6 },
    input: { flex: 1, minWidth: 0, minHeight: 44, borderWidth: 1, borderColor: CONTROL_LINE, borderRadius: 4, paddingHorizontal: 10, color: TEXT, backgroundColor: CARD },
    caption: { color: MUTED, fontSize: 12, lineHeight: 18, flexShrink: 1 },
    name: { color: TEXT, fontSize: 15, fontWeight: '700', flexShrink: 1 },
    reference: { gap: 10 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
    referenceActions: { flexDirection: 'row' },
    filterPair: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    filterCell: { flex: 1, minWidth: 0 },
    range: { flexDirection: 'row', gap: 8 },
    result: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL, padding: 10, gap: 10 },
    resultScore: { borderBottomWidth: 1, borderColor: LINE, paddingBottom: 8 },
    score: { color: ACCENT, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  }),
}));
