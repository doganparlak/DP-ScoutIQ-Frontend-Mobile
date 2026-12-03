import React from 'react';
import {ActivityIndicator, FlatList, Modal, Pressable, Text, TextInput, View} from 'react-native';
import {Check, ChevronDown, X} from 'lucide-react-native';
import {useTranslation} from 'react-i18next';
import {useFocusEffect} from '@react-navigation/native';
import {createThemedStyles, useThemedStyles, type ThemeColors} from '@/theme';
import {getTeamFixtureOptions, searchTeamFixtures, type MatchFixture, type MatchForecastResponse, type TeamFixtureOptions} from '@/services/matchPool';
import {getProForecastAccess, readProForecastSearch, unlockProForecast, writeProForecastSearch, type ProForecastSearch} from '@/services/proMatchForecast';
import {normalizeSearchText, optionMatchesSearch} from '@/utils/searchSuggestions';
import {predictionDateTime} from '@/utils/predictionPresentation';
import {sportmonksLeagueImage, sportmonksTeamImage} from '@/utils/sportmonksImages';
import MatchCrest from './MatchCrest';
import PortfolioFilters from './PortfolioFilters';
import {ProButton} from './ProWorkspaceControls';
import PreMatchForecast from './PreMatchForecast';
import {TutorialPageGuide} from './Tutorial';

const starts = (value: string) => new Date(value.replace(' ', 'T') + (/Z$|[+-]\d\d:\d\d$/.test(value) ? '' : 'Z')).getTime();
const upcoming = (fixture: MatchFixture) => ['NS', 'TBA'].includes(fixture.state?.code?.toUpperCase()) && starts(fixture.startingAt) > Date.now();

export default function ProMatchForecastFlow({userId, disabled=false, preview=false, unlimited=false, onOpenPlans, onAccessRequired, onCreditsChanged, onBusyChange}: {
  userId: number; disabled?: boolean; preview?: boolean; unlimited?: boolean; onOpenPlans: () => void; onAccessRequired: () => void;
  onCreditsChanged: () => void; onBusyChange: (busy: boolean) => void;
}) {
  const {s, JADE, MUTED, TEXT} = useThemedStyles(getTheme);
  const {i18n} = useTranslation(), tr = i18n.language.startsWith('tr');
  const [options, setOptions] = React.useState<TeamFixtureOptions>({teams: [], leagues: []});
  const [leagueId, setLeagueId] = React.useState<number>();
  const [teamId, setTeamId] = React.useState<number>();
  const [teamName, setTeamName] = React.useState('');
  const [fixtures, setFixtures] = React.useState<MatchFixture[]>([]);
  const [selected, setSelected] = React.useState<MatchFixture | null>(null);
  const [forecast, setForecast] = React.useState<MatchForecastResponse>();
  const [unlocked, setUnlocked] = React.useState(false);
  const [selector, setSelector] = React.useState<'league'|'team'|null>(null), [query, setQuery] = React.useState('');
  const [optionsLoading, setOptionsLoading] = React.useState(true), [loading, setLoading] = React.useState(false), [checking, setChecking] = React.useState(false), [opening, setOpening] = React.useState(false);
  const [error, setError] = React.useState(''), [accessError, setAccessError] = React.useState(''), [retry, setRetry] = React.useState(0), [searched, setSearched] = React.useState(false), [hydrated, setHydrated] = React.useState(false), [limit, setLimit] = React.useState(10);
  const mounted = React.useRef(true), generation = React.useRef(0), searchGeneration = React.useRef(0), openingRef = React.useRef(false);
  const callbacks = React.useRef({onBusyChange, onCreditsChanged}); callbacks.current = {onBusyChange, onCreditsChanged};
  const lastSearch = React.useRef<ProForecastSearch | null>(null);
  React.useEffect(() => {mounted.current = true; return () => {mounted.current = false; generation.current++; searchGeneration.current++; callbacks.current.onBusyChange(false);};}, []);
  React.useEffect(() => {
    let alive = true;
    readProForecastSearch(userId).then(saved => {
      if (!alive || !saved || lastSearch.current) return;
      lastSearch.current = saved; setLeagueId(saved.leagueId); setTeamId(saved.teamId); setTeamName(saved.teamName); setFixtures(saved.fixtures); setSearched(true);
      setSelected(saved.fixtures.find(f => f.fixtureId === saved.selectedId) || null);
    }).finally(() => {if (alive) setHydrated(true);});
    return () => {alive = false;};
  }, [userId]);
  React.useEffect(() => {
    let alive = true; setOptionsLoading(true); setError('');
    getTeamFixtureOptions(leagueId).then(value => {if (alive) setOptions(value);}).catch(() => {if (alive) setError(tr ? 'Takım ve ligler yüklenemedi.' : 'Could not load teams and leagues.');}).finally(() => {if (alive) setOptionsLoading(false);});
    return () => {alive = false;};
  }, [leagueId, retry, tr]);
  useFocusEffect(React.useCallback(() => {
    const token = ++generation.current;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setForecast(undefined); setAccessError(''); setUnlocked(false);
    if (!selected) {setChecking(false); return;}
    const fixtureId = selected.fixtureId, deadline = Date.now() + 180000;
    setChecking(true);
    const current = () => mounted.current && token === generation.current;
    const checkAccess = async () => {
      try {
        const result = await getProForecastAccess(fixtureId);
        if (!current()) return;
        setUnlocked(result.unlocked);
        if (result.status === 'processing' && result.unlocked) {
          if (Date.now() < deadline) {timer = setTimeout(() => void checkAccess(), 2500); return;}
          setAccessError(tr ? 'Öngörü hazırlanıyor. Yeniden yüklemek kredi kullanmaz.' : 'The forecast is being prepared. Reloading uses no additional credit.');
        } else if (result.status === 'ready' && result.unlocked) {
          setForecast({...result, status: 'ready'});
        } else if (result.unlocked) {
          setAccessError(tr ? 'Öngörü şu anda yüklenemedi. Yeniden yüklemek kredi kullanmaz.' : 'The forecast could not be loaded. Reloading uses no additional credit.');
        }
      } catch {
        if (!current()) return;
        setAccessError(tr ? 'Öngörü erişimi kontrol edilemedi.' : 'Could not check forecast access.');
      }
      if (current()) setChecking(false);
    };
    void checkAccess();
    return () => {generation.current++; clearTimeout(timer);};
  }, [selected?.fixtureId, tr]));
  function clearResults() {searchGeneration.current++; setLoading(false); setSelected(null); setFixtures([]); setSearched(false); setError('');}
  function choose(fixture: MatchFixture) {
    if (openingRef.current) return;
    setForecast(undefined); setSelected(fixture);
    if (lastSearch.current) {lastSearch.current = {...lastSearch.current, selectedId: fixture.fixtureId}; void writeProForecastSearch(userId, lastSearch.current);}
  }
  function changeMatch() {
    setSelected(null);
    setForecast(undefined);
    if (lastSearch.current) {
      lastSearch.current = {...lastSearch.current, selectedId: null};
      void writeProForecastSearch(userId, lastSearch.current);
    }
  }
  async function search() {
    if (!teamId || openingRef.current) return;
    const team = options.teams.find(t => t.id === teamId);
    if (!team) return;
    const token = ++searchGeneration.current; setLoading(true); setError(''); setSelected(null);
    try {
      const result = await searchTeamFixtures(team.leagueId, team.id);
      if (!mounted.current || token !== searchGeneration.current) return;
      const future = result.fixtures.filter(upcoming).sort((a,b) => starts(a.startingAt)-starts(b.startingAt));
      setFixtures(future); setTeamName(team.name); setSearched(true); setLimit(10);
      lastSearch.current = {leagueId, teamId: team.id, teamName: team.name, fixtures: future, selectedId: null};
      void writeProForecastSearch(userId, lastSearch.current);
    } catch {if (mounted.current && token === searchGeneration.current) setError(tr ? 'Maçlar yüklenemedi. Yeniden dene.' : 'Could not load fixtures. Try again.');}
    finally {if (mounted.current && token === searchGeneration.current) setLoading(false);}
  }
  async function openForecast() {
    if (!selected || openingRef.current) return;
    if (preview) {onAccessRequired(); return;}
    const token = generation.current, fixtureId = selected.fixtureId;
    openingRef.current = true; setOpening(true); setAccessError(''); callbacks.current.onBusyChange(true);
    try {
      const deadline = Date.now()+180000;
      while (mounted.current && token === generation.current) {
        const result = await unlockProForecast(fixtureId);
        if (!mounted.current || token !== generation.current) return;
        if (result.status === 'ready' && result.unlocked) {
          setForecast({...result, status:'ready'}); setUnlocked(true); callbacks.current.onCreditsChanged(); return;
        }
        if (result.status !== 'processing') {
          setAccessError(result.reason === 'model_unavailable' ? (tr ? 'Bu maç için henüz uygun bir öngörü modeli yok. Kredi kullanılmadı.' : 'No suitable forecast model is available yet. No credit was used.') : (tr ? 'Bu maç için yeterli veri bulunmuyor. Kredi kullanılmadı.' : 'There is not enough data for this match. No credit was used.')); return;
        }
        if (Date.now() >= deadline) {setAccessError(tr ? 'Öngörü hazırlanıyor. Biraz sonra yeniden dene.' : 'The forecast is being prepared. Please try again shortly.'); return;}
        await new Promise(resolve => setTimeout(resolve, 2500));
      }
    } catch (reason) {
      if (!mounted.current || token !== generation.current) return;
      if (String(reason).includes('CHAT_TRIAL_EXHAUSTED')) onAccessRequired();
      else setAccessError(String(reason).includes('FORECAST_MATCH_STARTED') ? (tr ? 'Maç başladı. Başka bir maç seç.' : 'The match has started. Choose another fixture.') : (tr ? 'Öngörü açılamadı. Yeniden dene; aynı maç için tekrar kredi alınmaz.' : 'Could not open the forecast. Retry; the same match is never charged twice.'));
    } finally {openingRef.current = false; if (mounted.current) setOpening(false); callbacks.current.onBusyChange(false);}
  }
  const busy = opening || loading, blocked = disabled || busy || !hydrated;
  const visible = fixtures.filter(upcoming);
  const league = options.leagues.find(l => l.id === leagueId);
  const competition = (item: {country?: string | null; name: string}) => [item.country, item.name].filter(Boolean).join(' · ');
  const choices = (selector === 'league' ? options.leagues.map(item => ({id:item.id,name:competition(item)})) : options.teams)
    .filter(item => optionMatchesSearch(item.name, normalizeSearchText(query)));
  const clear = () => {
    setLeagueId(undefined); setTeamId(undefined); setTeamName(''); clearResults();
  };
  return <View style={s.flow} testID="pro-forecast-workspace">
    {!selected && <>
      <PortfolioFilters active={!!(leagueId || teamId)} clearDisabled={blocked} onClear={clear} footer={
        <ProButton testID="pro-forecast-search" primary disabled={blocked || !teamId || optionsLoading} onPress={()=>void search()}
          label={loading ? (tr?'Maçlar yükleniyor…':'Loading matches…') : (tr?'Maçları Göster':'Show Matches')}/>
      }>
        <View style={s.fields}>{(['league','team'] as const).map(field => <View key={field} style={s.field}>
          <Text style={s.label}>{field==='league'?(tr?'Lig':'League'):(tr?'Takım':'Team')}</Text>
          <Pressable testID={`pro-forecast-${field}`} accessibilityRole="button" disabled={blocked || optionsLoading}
            style={[s.input, (blocked || optionsLoading) && s.disabled]} onPress={() => {setQuery(''); setSelector(field);}}>
            <Text numberOfLines={1} style={[s.inputText, {color: (field==='league'?league:teamId) ? TEXT : MUTED}]}>
              {field==='league' ? (league?competition(league):(tr?'Tüm ligler':'All leagues')) : (options.teams.find(t=>t.id===teamId)?.name || teamName || (tr?'Takım seç':'Select team'))}
            </Text>
            <ChevronDown size={15} color={MUTED}/>
          </Pressable>
        </View>)}</View>
        <Text style={s.hint}>{tr?'Takımın tüm organizasyonlardaki yaklaşan maçları.':'Upcoming fixtures across all of the team’s competitions.'}</Text>
      </PortfolioFilters>
      {optionsLoading && <ActivityIndicator color={JADE}/>}
      {!!error && <View style={s.panel}><Text accessibilityLiveRegion="polite" style={s.hint}>{error}</Text><ProButton label={tr?'Yeniden Dene':'Retry'} onPress={()=>setRetry(n=>n+1)}/></View>}
      {searched && !loading && <View style={s.panel} testID="pro-forecast-fixtures">
        <Text accessibilityRole="header" style={s.title}>{tr?'Yaklaşan Maçlar':'Upcoming Matches'}</Text>
        {!visible.length && <Text style={s.hint}>{tr?'Bu takım için yaklaşan maç bulunamadı.':'No upcoming fixtures found for this team.'}</Text>}
        {visible.slice(0,limit).map(fixture => {
          return <Pressable testID={`pro-forecast-fixture-${fixture.fixtureId}`} key={fixture.fixtureId} accessibilityRole="button" disabled={blocked}
            onPress={()=>choose(fixture)} style={({pressed}) => [s.fixture, pressed && s.selected]}>
            <View style={s.fixtureDetails}>
              {[fixture.homeTeam,fixture.awayTeam].map((team, index)=><View style={s.metadataRow} key={index}>
                <MatchCrest imageUrl={team.imageUrl} fallback={sportmonksTeamImage(team.id)}/>
                <Text style={s.fixtureName}>{team.name}</Text>
              </View>)}
              <View style={s.metadataRow}>
                <MatchCrest imageUrl={fixture.league.imageUrl} fallback={sportmonksLeagueImage(fixture.league.id)} league size={13}/>
                <Text style={s.hint}>{fixture.league.name} · {predictionDateTime(fixture.startingAt,tr)}</Text>
              </View>
            </View>
          </Pressable>;
        })}
        {visible.length>limit && <ProButton onPress={()=>setLimit(n=>n+10)} label={tr?'Daha Fazla Maç':'More Matches'}/>}
      </View>}
    </>}
    <TutorialPageGuide page="proForecast" frame={1}/>
    {selected && <>
      <View style={s.panel} testID="pro-forecast-selected">
        <View style={s.matchHeading}>
          <Text accessibilityRole="header" style={s.title}>{tr?'Seçilen Maç':'Selected Match'}</Text>
          <Pressable testID="pro-forecast-change" accessibilityRole="button" disabled={opening}
            onPress={changeMatch} style={[s.changeMatch, opening && s.disabled]}>
            <Text style={s.changeText}>{tr?'Maçı Değiştir':'Change Match'}</Text>
          </Pressable>
        </View>
        <View style={s.teams}>
          {[selected.homeTeam, selected.awayTeam].map((team, index)=><View style={s.team} key={index}>
            <MatchCrest imageUrl={team.imageUrl} fallback={sportmonksTeamImage(team.id)} size={32}/>
            <Text style={s.teamName}>{team.name}</Text>
            <Text style={s.hint}>{index === 0 ? (tr?'Ev sahibi':'Home') : (tr?'Deplasman':'Away')}</Text>
          </View>)}
        </View>
        <View style={s.metadataRow}>
          <MatchCrest imageUrl={selected.league.imageUrl} fallback={sportmonksLeagueImage(selected.league.id)} league/>
          <Text style={s.hint}>{selected.league.name} · {predictionDateTime(selected.startingAt,tr)}</Text>
        </View>
        {checking ? <View style={s.metadataRow}><ActivityIndicator color={JADE}/><Text style={s.hint}>{tr?'Öngörü yükleniyor…':'Loading forecast…'}</Text></View> : !forecast && <>
          {!unlimited && <Text style={s.hint}>{unlocked ? (tr?'Bu maç zaten açık. Yeniden yüklemek kredi kullanmaz.':'This match is already unlocked. Reloading uses no additional credit.') : (tr?'İlk açılışta 1 kredi kullanılır. Bu maçı tekrar açmak ücretsizdir.':'Opening costs 1 credit. Reopening this match is free.')}</Text>}
          <ProButton testID="pro-forecast-open" primary disabled={blocked || !upcoming(selected)} onPress={()=>void openForecast()}
            label={opening ? (tr?'Hazırlanıyor…':'Preparing…') : (unlocked ? (tr?'Yeniden Yükle':'Reload Forecast') : (tr?'Öngörüyü Aç':'Open Forecast'))}/>
          {!upcoming(selected) && <Text style={s.hint}>{tr?'Bu maç başladı. Yeni bir öngörü için yaklaşan bir maç seç.':'This match has started. Select an upcoming fixture for a new forecast.'}</Text>}
        </>}
        {!!accessError && <Text accessibilityLiveRegion="polite" style={s.hint}>{accessError}</Text>}
      </View>
      {!!forecast && !checking && <PreMatchForecast workspace key={selected.fixtureId} fixtureId={selected.fixtureId} active tr={tr} free={false} onOpenPlans={onOpenPlans} providedForecast={forecast}/>}
    </>}
    <Modal transparent visible={!!selector} animationType="fade" onRequestClose={()=>setSelector(null)}>
      <View style={s.backdrop}><View style={s.modal} accessibilityViewIsModal>
        <View style={s.matchHeading}>
          <Text accessibilityRole="header" style={s.title}>{selector==='league'?(tr?'Lig':'League'):(tr?'Takım':'Team')}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={tr?'Kapat':'Close'} onPress={()=>setSelector(null)} style={s.close}><X size={20} color={MUTED}/></Pressable>
        </View>
        <TextInput testID="pro-forecast-picker-search" value={query} onChangeText={setQuery} placeholder={tr?'Ara…':'Search…'} placeholderTextColor={MUTED} style={[s.input,{color:TEXT}]} autoCorrect={false}/>
        <FlatList keyboardShouldPersistTaps="handled" data={choices} keyExtractor={item=>String(item.id)} initialNumToRender={20}
          ListHeaderComponent={selector==='league' ? <Pressable accessibilityRole="button" style={s.option} onPress={()=>{setLeagueId(undefined);clearResults();setSelector(null);}}><Text style={s.changeText}>{tr?'Tüm ligler':'All leagues'}</Text></Pressable> : null}
          ListEmptyComponent={<Text style={s.hint}>{tr?'Sonuç bulunamadı.':'No results found.'}</Text>}
          renderItem={({item})=>{
            const isSelected = item.id === (selector==='league' ? leagueId : teamId);
            return <Pressable testID={`pro-forecast-option-${item.id}`} accessibilityRole="radio" accessibilityState={{selected:isSelected}}
              style={[s.option,isSelected && s.selected]} onPress={()=>{
                clearResults();
                if(selector==='league'){setLeagueId(item.id);setTeamId(undefined);setTeamName('');}
                else{setTeamId(item.id);setTeamName(item.name);}
                setSelector(null);
              }}><Text style={s.inputText}>{item.name}</Text>{isSelected && <Check size={16} color={JADE}/>}</Pressable>;
          }}/>
      </View></View>
    </Modal>
  </View>;
}

const getTheme = createThemedStyles(({CARD, CONTROL_LINE, JADE, LINE, TEXT, MUTED, PANEL, SELECTED}: ThemeColors) => ({
  JADE, MUTED, TEXT,
  s: {
    flow: {gap:12},
    panel: {backgroundColor:PANEL,borderWidth:1,borderColor:LINE,padding:12,gap:10},
    fields: {flexDirection:'row' as const, gap:10},
    field: {flex:1,minWidth:0,gap:4},
    label: {color:MUTED,fontSize:12,fontWeight:'500' as const},
    title: {color:TEXT,fontSize:15,fontWeight:'600' as const},
    hint: {color:MUTED,fontSize:12,lineHeight:18,flexShrink:1},
    input: {borderWidth:1,borderColor:CONTROL_LINE,borderRadius:4,paddingHorizontal:10,minHeight:44,flexDirection:'row' as const,alignItems:'center' as const,gap:6,backgroundColor:CARD},
    inputText: {flex:1,minWidth:0,color:TEXT,fontSize:13},
    disabled: {opacity:.48},
    fixture: {borderWidth:1,borderColor:LINE,padding:10,flexDirection:'row' as const,alignItems:'center' as const,gap:8,backgroundColor:CARD},
    selected: {borderColor:JADE,backgroundColor:SELECTED},
    fixtureDetails: {flex:1,gap:5},
    fixtureName: {color:TEXT,fontSize:13,lineHeight:18,fontWeight:'600' as const,flexShrink:1},
    matchHeading: {flexDirection:'row' as const,alignItems:'center' as const,justifyContent:'space-between' as const,flexWrap:'wrap' as const,gap:6},
    changeMatch: {minHeight:44,justifyContent:'center' as const,paddingHorizontal:6},
    changeText: {color:JADE,fontSize:13,fontWeight:'600' as const},
    teams: {flexDirection:'row' as const,gap:8},
    team: {flex:1,minWidth:0,alignItems:'center' as const,padding:9,gap:5,borderWidth:1,borderColor:LINE,backgroundColor:CARD},
    teamName: {color:TEXT,fontSize:13,lineHeight:18,fontWeight:'600' as const,textAlign:'center' as const},
    metadataRow: {flexDirection:'row' as const,alignItems:'center' as const,gap:6},
    backdrop: {flex:1,justifyContent:'center' as const,alignItems:'center' as const,padding:20,backgroundColor:'rgba(0,0,0,0.62)'},
    modal: {width:'100%' as const,maxWidth:560,height:'68%' as const,backgroundColor:PANEL,borderWidth:1,borderColor:LINE,padding:12,gap:8},
    close: {width:44,height:44,alignItems:'center' as const,justifyContent:'center' as const},
    option: {minHeight:44,paddingHorizontal:9,paddingVertical:8,borderBottomWidth:1,borderColor:LINE,flexDirection:'row' as const,alignItems:'center' as const,gap:6},
  },
}));
