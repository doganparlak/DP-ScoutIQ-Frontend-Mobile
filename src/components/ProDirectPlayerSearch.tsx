import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { useNavigation } from '@react-navigation/native';
import { ArrowLeft, ChevronRight } from 'lucide-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator,Keyboard,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions } from 'react-native';
import { ProGuidedScrollView,TutorialPageGuide } from './Tutorial';

import { getPlayerPoolOptions,normalizeProPlayer,proWorkspaceRequest,rolePickerCode,searchPlayerPool,type PlayerPoolFilterOptions } from '@/services/api';
import { resolveSimilarReference } from '@/services/similarPlayers';
import { sportmonksTeamImage } from '@/utils/sportmonksImages';
import { Badge } from './LeaguePerformanceControls';
import PlayerCard from './PlayerCard';
import MatchCrest from './MatchCrest';
import PortfolioFilters from './PortfolioFilters';
import PortfolioSelectionField from './PortfolioSelectionField';
import PortfolioCardModal from './PortfolioCardModal';
import ProPlayerDiscovery from './ProPlayerDiscovery';
import ProPlayerFit from './ProPlayerFit';
import ProPlayerInspection from './ProPlayerInspection';
import ProSimilarPlayerFlow from './ProSimilarPlayerFlow';

import { ProFilterInput,ProTrialHint,getThemed_proStyles as __getThemed_styles,workspaceRequestId,type ProInspection,type ProPlayerEntry } from './ProWorkspaceControls';

const DIRECT_PLAYER_RESULT_LIMIT = 15;
type ProView={kind:'inspect'|'fit'|'similar';entry:ProPlayerEntry};
const viewKey=(value:ProView|null)=>value?JSON.stringify([value.kind,value.entry.id,value.entry.discoveryContext||null]):'direct';

function DirectAction({ label, testID, onPress, disabled = false, primary = false }: {
  label: string; testID: string; onPress: () => void; disabled?: boolean; primary?: boolean;
}) {
  const { workspaceStyles: styles } = useThemedStyles(getModuleTheme);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [styles.button, primary && styles.primary, disabled && styles.disabled, pressed && styles.pressed]}>
      <Text style={[styles.buttonText, primary && styles.primaryText]}>{label}</Text>
    </Pressable>
  );
}

function DirectSearchResult({ entry, tr, index, busy, onOpen, onInspect, onFit, onSimilar }: {
  entry: ProPlayerEntry; tr: boolean; index: number; busy: boolean; onOpen: () => void;
  onInspect: () => void; onFit: () => void; onSimilar: () => void;
}) {
  const { workspaceStyles: styles, MUTED } = useThemedStyles(getModuleTheme);
  const { name, meta } = entry.player;
  const role = rolePickerCode(meta?.primaryPositionCode ?? meta?.roles?.[0]);
  const details = [meta?.league, meta?.nationality, role, meta?.age && (tr ? `${meta.age} yaş` : `Age ${meta.age}`)].filter(Boolean).join(' · ');
  return (
    <View style={styles.player}>
      <Pressable testID={`pro-direct-player-${index}`} accessibilityRole="button"
        accessibilityLabel={tr ? `${name} oyuncu kartı` : `${name} player card`}
        onPress={onOpen} style={({ pressed }) => [styles.playerIdentity, pressed && styles.pressed]}>
        <View style={styles.portrait}><Badge player url={meta?.imageUrl} size={40} /></View>
        <View style={styles.playerCopy}>
          <Text style={styles.playerName}>{name}</Text>
          {!!meta?.team && <View style={styles.club}>
            <MatchCrest imageUrl={meta.teamLogoUrl} fallback={sportmonksTeamImage(meta.teamId)} size={14} />
            <Text style={[styles.caption, styles.clubName]}>{meta.team}</Text>
          </View>}
          {!!details && <Text style={styles.caption}>{details}</Text>}
        </View>
        <ChevronRight size={17} color={MUTED} />
      </Pressable>
      <View style={styles.playerActions}>
        <View style={styles.action}><DirectAction testID={`pro-direct-inspect-${index}`} label={tr ? 'İncele' : 'Inspect'} onPress={onInspect} disabled={busy} primary /></View>
        <View style={styles.action}><DirectAction testID={`pro-direct-fit-${index}`} label={tr ? 'Uyum' : 'Fit'} onPress={onFit} disabled={busy} /></View>
        <View style={styles.action}><DirectAction testID={`pro-direct-similar-${index}`} label={tr ? 'Benzeri' : 'Similar'} onPress={onSimilar} disabled={busy} /></View>
      </View>
    </View>
  );
}

export default function ProDirectPlayerSearch({onGuidePageChange, trial=false, mode='direct', sessionId, strategy, onEditStrategy, onAccessRequired, onCreditsChanged, onBusyChange}: {onGuidePageChange?:(page:string)=>void;trial?:boolean;mode?:'direct'|'discovery'; sessionId: string; strategy: string; onEditStrategy: () => void; onAccessRequired: () => void; onCreditsChanged: () => void; onBusyChange: (busy: boolean) => void}) {
  const themed = useThemedStyles(getModuleTheme);
  const { styles, workspaceStyles, JADE } = themed;

  const {i18n, t} = useTranslation(), tr = i18n.language.startsWith('tr'), navigation = useNavigation<any>(), {width, fontScale} = useWindowDimensions();
  const [preview, setPreview] = React.useState<ProPlayerEntry | null>(null);
  const [filters, setFilters] = React.useState({name: '', nationality: '', team: ''});
  const [options, setOptions] = React.useState<PlayerPoolFilterOptions | null>(null), [optionsFailed, setOptionsFailed] = React.useState(false);
  const [optionsLoading, setOptionsLoading] = React.useState(false);
  const optionsRequest = React.useRef(false);
  const [rows, setRows] = React.useState<ProPlayerEntry[]>([]), [searched, setSearched] = React.useState(false), [loading, setLoading] = React.useState(false), [busy, setBusy] = React.useState(false), [error, setError] = React.useState('');
  const [view, setView] = React.useState<ProView|null>(null);
  const [history,setHistory]=React.useState<(ProView|null)[]>([]),[visited,setVisited]=React.useState<ProView[]>([]),[childBusy,setChildBusy]=React.useState(false);
  const request = React.useRef(0), mounted = React.useRef(true), actionLock = React.useRef(false), cache = React.useRef(new Map<string, ProInspection>()), pending = React.useRef<{key: string; id: string} | null>(null);
  const similarCache=React.useRef(new Map());
  const fitCache = React.useRef(new Map());
  const [fitGuidePage,setFitGuidePage]=React.useState('proFit');
  React.useEffect(()=>{onGuidePageChange?.(view?.kind==='inspect'?'proInspect':view?.kind==='similar'?'proSimilar':view?.kind==='fit'?fitGuidePage:mode==='discovery'?'proDiscovery':'proDirect');},[view?.kind,mode,fitGuidePage,onGuidePageChange]);
  const scroll = React.useRef<ScrollView>(null), searchOffset = React.useRef(0), restore = React.useRef(false);
  const callbacks = React.useRef({onBusyChange, onAccessRequired, onCreditsChanged}); callbacks.current = {onBusyChange, onAccessRequired, onCreditsChanged};
  React.useEffect(() => {callbacks.current.onBusyChange(loading || busy || childBusy);}, [loading, busy, childBusy]);
  React.useEffect(() => {
    mounted.current = true;
    return () => {mounted.current = false; request.current++; callbacks.current.onBusyChange(false);};
  }, []);
  async function loadOptions() {
    if (options || optionsRequest.current) return;
    optionsRequest.current = true;
    setOptionsLoading(true);
    setOptionsFailed(false);
    try {
      const value = await getPlayerPoolOptions(false);
      if (mounted.current) setOptions(value);
    } catch {
      if (mounted.current) setOptionsFailed(true);
    } finally {
      optionsRequest.current = false;
      if (mounted.current) setOptionsLoading(false);
    }
  }
  React.useEffect(()=>{setView(null);setHistory([]);setError('');setPreview(null);},[mode]);
  function navigateView(next:ProView|null){
    if(viewKey(next)===viewKey(view))return;
    setHistory(previous=>[...previous,view]);
    if(next)setVisited(previous=>previous.some(item=>viewKey(item)===viewKey(next))?previous:[...previous,next]);
    setView(next);setError('');
    if(!next)restore.current=true;
  }
  function inspectionKey(entry:ProPlayerEntry){return JSON.stringify([entry.id,i18n.language,'pro-v4',entry.discoveryContext||null]);}
  function checkFit(entry:ProPlayerEntry){navigateView({kind:'fit',entry});}
  function change(key: keyof typeof filters, value: string) {if (filters[key] === value) return; request.current++; setFilters(current => ({...current, [key]: value})); setRows([]); setSearched(false); setLoading(false); setError('');}
  const hasCriteria = Object.values(filters).some(value => value.trim());
  function clearFilters() {
    Keyboard.dismiss();
    request.current++;
    setFilters({ name: '', nationality: '', team: '' });
    setRows([]);
    setSearched(false);
    setLoading(false);
    setError('');
  }
  async function search() {
    if (loading || busy || !hasCriteria) return;
    Keyboard.dismiss(); const version = ++request.current; setLoading(true); setError('');
    try {const values = await searchPlayerPool({name: filters.name.trim() || undefined, nationality: filters.nationality.trim() || undefined, team: filters.team.trim() || undefined, limit: DIRECT_PLAYER_RESULT_LIMIT}); if (version !== request.current) return; setRows(values.slice(0, DIRECT_PLAYER_RESULT_LIMIT)); setSearched(true);}
    catch {if (version === request.current) {setRows([]); setError(tr ? 'Oyuncular yüklenemedi. Lütfen tekrar dene.' : 'Could not load players. Please try again.');}}
    finally {if (version === request.current) setLoading(false);}
  }
  async function inspect(entry: ProPlayerEntry) {
    if (actionLock.current) return;
    const key = inspectionKey(entry);
    navigateView({kind:'inspect',entry}); setError(''); Keyboard.dismiss();
    if (cache.current.has(key)) return;
    actionLock.current = true; setBusy(true);
    if (pending.current?.key !== key) pending.current = {key, id: workspaceRequestId()};
    try {
      const response = await proWorkspaceRequest<{row: {id: number; content: Record<string, unknown>}; stats: {metric: string; value: number}[]}>('inspect', {
        playerId: Number(entry.id),
        sessionId,
        requestId: pending.current.id,
        strategy,
        discoveryContext: entry.discoveryContext,
        includeInsights: false,
      });
      if (!mounted.current) return;
      const normalized = normalizeProPlayer(response.row);
      const value = {entry: {...normalized, discoveryContext:entry.discoveryContext, player: {...normalized.player, reportSourceStats: normalized.player.stats, stats: response.stats}}, sourceStats: normalized.player.stats, matchCount: Number(response.row.content.match_count) || undefined};
      cache.current.set(key, value); pending.current = null; callbacks.current.onCreditsChanged();
    } catch (err) {
      if (mounted.current) {if (String(err).includes('CHAT_TRIAL_EXHAUSTED')) callbacks.current.onAccessRequired(); else setError(tr ? 'Profil açılamadı. Yeniden dene.' : 'Could not open this profile. Please retry.');}
    } finally {actionLock.current = false; if (mounted.current) setBusy(false);}
  }
  async function similar(entry: ProPlayerEntry) {
    if (actionLock.current) return; actionLock.current = true; setBusy(true);
    try {const reference = await resolveSimilarReference(entry.player, entry.id); if (mounted.current) navigateView({kind:'similar',entry:{...reference,discoveryContext:entry.discoveryContext}});}
    catch {if (mounted.current) setError(tr ? 'Bu oyuncu için benzer profiller yüklenemedi.' : 'Similar profiles could not be opened.');}
    finally {actionLock.current = false; if (mounted.current) setBusy(false);}
  }
  function back(){if(busy||childBusy||!history.length)return;const previous=history[history.length-1];setHistory(items=>items.slice(0,-1));setView(previous);setError('');if(!previous)restore.current=true;}
  const previous=history[history.length-1];
  const previousTitle=previous?.kind==='inspect'?(tr?'Oyuncuyu İncele':'Player Inspection'):previous?.kind==='fit'?(tr?'Uyum':'Player Fit'):previous?.kind==='similar'?(tr?'Benzer Oyuncular':'Similar Players'):(mode==='discovery'?(tr?'Oyuncu Keşfi':'Player Discovery'):(tr?'Doğrudan Arama':'Direct Search'));
  const split = width / fontScale >= 350;
  return <View style={{flex: 1}}>
    {!!history.length && (
      <Pressable testID={view?.kind === 'inspect' ? 'pro-inspection-back' : 'pro-workflow-back'} accessibilityRole="button"
        accessibilityState={{ disabled: busy || childBusy }} disabled={busy || childBusy} onPress={back}
        style={({ pressed }) => [workspaceStyles.inspectionBack, pressed && workspaceStyles.pressed, (busy || childBusy) && workspaceStyles.disabled]}>
        <ArrowLeft size={16} color={JADE} />
        <Text style={workspaceStyles.primaryText}>{previousTitle}</Text>
      </Pressable>
    )}
    {/* Keep the search scroll view mounted while inspecting a player. */}
    <ProGuidedScrollView ref={scroll} style={{flex: view ? 0 : 1, display: view ? 'none' : 'flex'}} contentContainerStyle={mode === 'direct' ? workspaceStyles.content : styles.content} keyboardShouldPersistTaps="handled" onScroll={event => {searchOffset.current = event.nativeEvent.contentOffset.y;}} scrollEventThrottle={16} onContentSizeChange={() => {if (restore.current) {restore.current = false; scroll.current?.scrollTo({y: searchOffset.current, animated: false});}}}>
      <View style={[workspaceStyles.sections, mode !== 'direct' && { display: 'none' }]}>
        <TutorialPageGuide page="proDirect" frame={0} />
        <PortfolioFilters title={tr ? 'Arama Kriterleri' : 'Search Criteria'}
          active={hasCriteria} clearDisabled={busy} onClear={clearFilters}
          footer={<DirectAction testID="pro-direct-search" primary
            label={loading ? (tr ? 'Aranıyor…' : 'Searching…') : (tr ? 'Oyuncu Ara' : 'Search Players')}
            disabled={loading || busy || !hasCriteria} onPress={() => void search()} />}>
          <ProFilterInput workspace testID="pro-direct-name" label={tr ? 'Oyuncu adı' : 'Player name'}
            value={filters.name} onChange={value => change('name', value)} onSubmit={() => void search()}
            placeholder={tr ? 'Ad veya soyad' : 'First name or surname'} disabled={busy} />
          <View style={split ? workspaceStyles.filterPair : workspaceStyles.sections}>
            {(['nationality', 'team'] as const).map(key => (
              <PortfolioSelectionField key={key} testID={`pro-direct-${key}`} single stableHeight disabled={busy}
                label={t(key === 'nationality' ? 'proDirectNationality' : 'proDirectCurrentTeam')}
                placeholder={t(key === 'nationality' ? 'proDirectAllCountries' : 'proDirectAllTeams')}
                value={filters[key] ? [filters[key]] : []}
                options={(key === 'nationality' ? options?.nationalities : options?.teams) ?? []}
                loading={optionsLoading} error={optionsFailed ? t('proDirectOptionsError') : undefined}
                onOpen={() => void loadOptions()} onRetry={() => void loadOptions()}
                onChange={value => change(key, value[0] ?? '')} />
            ))}
          </View>
        </PortfolioFilters>
        <TutorialPageGuide page="proDirect" frame={1} />
        {(searched || loading || error) ? (
          <View style={workspaceStyles.results} accessibilityLiveRegion="polite">
            <View style={workspaceStyles.resultsHeading}>
              <Text accessibilityRole="header" style={workspaceStyles.heading}>{tr ? 'Arama Sonuçları' : 'Search Results'}</Text>
              {searched && !loading && !error && <Text style={workspaceStyles.caption}>{rows.length}</Text>}
            </View>
            {error ? <Text style={workspaceStyles.error}>{error}</Text>
              : loading ? <View style={workspaceStyles.status}>
                <ActivityIndicator size="small" color={JADE} />
                <Text style={workspaceStyles.caption}>{tr ? 'Oyuncular aranıyor…' : 'Searching players…'}</Text>
              </View>
                : rows.length ? (
                  <View style={workspaceStyles.resultList}>
                    <ProTrialHint trial={trial} action={tr ? 'İncele' : 'Inspect'} />
                    {rows.map((entry, index) => (
                      <DirectSearchResult key={entry.id} entry={entry} tr={tr} index={index + 1} busy={busy}
                        onOpen={() => setPreview(entry)} onInspect={() => void inspect(entry)}
                        onFit={() => checkFit(entry)} onSimilar={() => void similar(entry)} />
                    ))}
                    {rows.length >= DIRECT_PLAYER_RESULT_LIMIT && <Text style={workspaceStyles.caption}>{tr
                      ? 'İlk 15 sonuç gösteriliyor. Aramanı daraltmak için filtreleri düzenle.'
                      : 'Showing the first 15 matches. Refine your filters to narrow the results.'}</Text>}
                  </View>
                ) : (
                  <Text style={workspaceStyles.statusText}>{tr
                    ? 'Oyuncu bulunamadı. Farklı bir isim dene veya filtrelerini değiştir.'
                    : 'No players found. Try another name or adjust your filters.'}</Text>
                )}
          </View>
        ) : null}
      </View>
      <View style={{display:mode==='discovery'?'flex':'none'}}><ProPlayerDiscovery trial={trial} sessionId={sessionId} strategy={strategy} onEditStrategy={onEditStrategy} onAccessRequired={onAccessRequired} onCreditsChanged={onCreditsChanged} onBusyChange={setChildBusy} onInspect={entry=>void inspect(entry)} onSimilar={entry=>void similar(entry)} onResultsShown={y=>scroll.current?.scrollTo({y,animated:true})}/></View>
    </ProGuidedScrollView>
    {visited.map(item=>{const active=viewKey(view)===viewKey(item);const saved=cache.current.get(inspectionKey(item.entry));return <View key={viewKey(item)} style={{flex:active?1:0,display:active?'flex':'none'}}>
      {item.kind === 'inspect' && (
        <ProGuidedScrollView testID="pro-inspection-scroll" contentContainerStyle={workspaceStyles.content} keyboardShouldPersistTaps="handled">
          {active && busy ? <View style={workspaceStyles.status}>
            <ActivityIndicator size="small" color={JADE} />
            <Text style={workspaceStyles.caption}>{tr ? 'Profil açılıyor…' : 'Opening profile…'}</Text>
          </View> : saved ? (
            <ProPlayerInspection guideActive={active} value={saved}
              onFindSimilar={() => void similar(saved.entry)} onCheckFit={() => checkFit(saved.entry)} />
          ) : <View style={workspaceStyles.sections}>
            <Text style={workspaceStyles.error}>{active && error ? error : tr ? 'Profil açılamadı.' : 'Profile unavailable.'}</Text>
            <DirectAction testID="pro-inspection-retry" label={tr ? 'Yeniden dene' : 'Retry'} onPress={() => void inspect(item.entry)} primary />
          </View>}
        </ProGuidedScrollView>
      )}
      {item.kind==='similar'&&<ProSimilarPlayerFlow guideActive={active} trial={trial} reference={item.entry} cache={similarCache.current} onInspect={entry=>void inspect(entry)} onCheckFit={checkFit} onSimilar={entry=>void similar(entry)} onDirectSearch={()=>navigateView(null)} onBusyChange={setChildBusy}/>}
      {item.kind==='fit'&&<ProPlayerFit guideActive={active} onGuidePageChange={setFitGuidePage} trial={trial} onFindSimilar={()=>void similar(item.entry)} cache={fitCache.current} entry={item.entry} sessionId={sessionId} strategy={strategy} onEditStrategy={onEditStrategy} onAccessRequired={onAccessRequired} onCreditsChanged={onCreditsChanged} onBusyChange={setChildBusy}/>}
    </View>;})}
    {preview && (
      <PortfolioCardModal title={t('playerCard', 'Player Card')} onClose={() => setPreview(null)}>
        <PlayerCard portfolio player={preview.player} hideActions hideScores />
      </PortfolioCardModal>
    )}
  </View>;
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const { CARD, JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT, DANGER } = colors;
  const styles = __getThemed_styles(colors);
  const workspaceStyles = StyleSheet.create({
    inspectionBack: { minHeight: 44, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 7, paddingHorizontal: 14 },
    content: { padding: 14, paddingBottom: 32, width: '100%', maxWidth: 720, alignSelf: 'center' },
    sections: { gap: 12 },
    filterPair: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    results: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    resultsHeading: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, backgroundColor: RAIL, borderBottomWidth: 1, borderColor: LINE },
    heading: { flex: 1, color: TEXT, fontSize: 15, fontWeight: '600' },
    caption: { color: MUTED, fontSize: 12, lineHeight: 17 },
    status: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
    statusText: { color: MUTED, fontSize: 13, lineHeight: 18, padding: 12 },
    error: { color: DANGER, fontSize: 13, lineHeight: 18, padding: 12 },
    resultList: { padding: 10, gap: 8 },
    player: { borderWidth: 1, borderColor: LINE, backgroundColor: CARD },
    playerIdentity: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 9, padding: 10 },
    portrait: { backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
    playerCopy: { flex: 1, minWidth: 0, gap: 2 },
    playerName: { color: TEXT, fontSize: 14, fontWeight: '700' },
    club: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    clubName: { flexShrink: 1 },
    playerActions: { flexDirection: 'row', alignItems: 'stretch', gap: 6, padding: 6, borderTopWidth: 1, borderColor: LINE },
    action: { flex: 1, minWidth: 0 },
    button: { minHeight: 44, flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 6, backgroundColor: CARD, borderWidth: 1, borderColor: LINE },
    buttonText: { color: TEXT, fontSize: 13, fontWeight: '600', textAlign: 'center' },
    primary: { backgroundColor: SELECTED },
    primaryText: { color: JADE },
    pressed: { backgroundColor: SELECTED, opacity: 0.78 },
    disabled: { opacity: 0.5 },
  });
  return { styles, workspaceStyles, JADE, MUTED };
});
