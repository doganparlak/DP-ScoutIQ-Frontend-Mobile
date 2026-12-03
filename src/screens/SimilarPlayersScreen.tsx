import InlineBannerSlot from '@/ads/InlineBannerSlot';
import BannerAdFreePrompt from '@/components/BannerAdFreePrompt';
import { useReportReward } from '@/ads/useReportReward';
import { readSimilarReference,writeSimilarReference } from '@/services/similarReferenceCache';
import { useWorkspaceActionAd } from '@/ads/useWorkspaceActionAd';
import { ContractDateFilter,ContractStatusFilter } from '@/components/ContractFilters';
import { Badge } from '@/components/LeaguePerformanceControls';
import LeaguePlayerCardModal from '@/components/LeaguePlayerCardModal';
import PlayerCard from '@/components/PlayerCard';
import MatchCrest from '@/components/MatchCrest';
import PortfolioFilters from '@/components/PortfolioFilters';
import PortfolioSelectionField from '@/components/PortfolioSelectionField';
import SimilarPlayersUpgradeModal from '@/components/SimilarPlayersUpgradeModal';
import { TutorialPageGuide, useTutorial } from '@/components/Tutorial';
import { getMe,getPlayerPoolOptions,searchPlayerPool,type PlayerPoolFilterOptions } from '@/services/api';
import { emptySimilarFilters,findSimilarPlayers,getSimilarEligibility,nextSimilarCount,similarFiltersValid,similarMoreAction,similarResultLimit,type SimilarFilters,type SimilarMatch,type SimilarReference } from '@/services/similarPlayers';
import { createThemedStyles,useThemedStyles } from '@/theme';
import type { PlayerData } from '@/types';
import { sportmonksTeamImage } from '@/utils/sportmonksImages';
import { portfolioViewportHeight } from '@/utils/portfolioLayout';
import { useFocusEffect,useIsFocused,useNavigation,useRoute } from '@react-navigation/native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator,Alert,Keyboard,Pressable,ScrollView,StyleSheet,Text,TextInput,View,useWindowDimensions } from 'react-native';


function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  const { s } = useThemedStyles(getModuleTheme);
  return (
    <View style={s.frame}>
      <View style={s.heading}>
        <Text accessibilityRole="header" style={s.title}>{title}</Text>
        {action}
      </View>
      <View style={s.body}>{children}</View>
    </View>
  );
}

function Button({ label, onPress, disabled = false, primary = false, testID }: {
  label: string; onPress: () => void; disabled?: boolean; primary?: boolean; testID?: string;
}) {
  const { s } = useThemedStyles(getModuleTheme);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [s.button, primary && s.primaryButton, disabled && s.disabled, pressed && s.pressed]}>
      <Text style={s.actionText}>{label}</Text>
    </Pressable>
  );
}

function PlayerIdentity({ player }: { player: PlayerData }) {
  const { s } = useThemedStyles(getModuleTheme);
  const meta = player.meta;
  const details = [meta?.team, meta?.nationality].filter(Boolean).join(' · ');
  return (
    <View style={s.identity}>
      <View style={s.portrait}><Badge player url={meta?.imageUrl} size={40} /></View>
      <View style={s.identityText}>
        <Text style={s.name}>{player.name}</Text>
        {!!details && <View style={s.entity}>
          {!!meta?.team && <MatchCrest imageUrl={meta.teamLogoUrl} fallback={sportmonksTeamImage(meta.teamId)} size={14} />}
          <Text style={[s.caption, s.entityText]}>{details}</Text>
        </View>}
      </View>
    </View>
  );
}

export default function SimilarPlayersScreen(){
  const { s, JADE, MUTED } = useThemedStyles(getModuleTheme);

  const {t,i18n}=useTranslation(),tr=i18n.language.startsWith('tr'),focused=useIsFocused();
  const {width,height,fontScale}=useWindowDimensions(),pairColumns=(width-66)/Math.max(1,fontScale)>=240;
  const route=useRoute<any>(),nav=useNavigation<any>(),ads=useWorkspaceActionAd();
  const tutorial = useTutorial();
  const [isFree, setIsFree] = React.useState(false);
  const [bannerPrompt, setBannerPrompt] = React.useState(false);
  const resultScroll=React.useRef<ScrollView>(null),revealNewRows=React.useRef(false);
  const scroll=React.useRef<ScrollView>(null),mounted=React.useRef(true),epoch=React.useRef(0),searchLock=React.useRef(false);
  const [reference,setReference]=React.useState<SimilarReference|null>(null),[eligibility,setEligibility]=React.useState<'idle'|'checking'|'eligible'|'insufficient'|'error'>('idle');
  const [filters,setFilters]=React.useState<SimilarFilters>(emptySimilarFilters),[minAge,setMinAge]=React.useState(''),[maxAge,setMaxAge]=React.useState('');
  const [options,setOptions]=React.useState<PlayerPoolFilterOptions|null>(null),[optionsError,setOptionsError]=React.useState(false),[optionsRetry,setOptionsRetry]=React.useState(0);
  const [results,setResults]=React.useState<SimilarMatch[]|null>(null),[visibleCount,setVisibleCount]=React.useState(3),[limit,setLimit]=React.useState(3),[loading,setLoading]=React.useState(false),[error,setError]=React.useState(''),[searchedKey,setSearchedKey]=React.useState(''),[card,setCard]=React.useState<SimilarReference|null>(null);
  const [referenceLoading,setReferenceLoading]=React.useState(true);
  const referenceOwner=React.useRef<number|null>(null);
  const referenceRef=React.useRef(reference);referenceRef.current=reference;
  const handledReference=React.useRef<SimilarReference|undefined>(undefined);
  const [hasMoreCandidates, setHasMoreCandidates] = React.useState<boolean | undefined>();
  const [rewardedEnabled, setRewardedEnabled] = React.useState(false);
  const baseLimit = React.useRef<number | null>(null);
  const [upgrade,setUpgrade]=React.useState<'plus'|'pro'|'done'|null>(null);
  const upgradeRef = React.useRef(upgrade);
  upgradeRef.current = upgrade;
  React.useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;epoch.current++;};},[]);
  useFocusEffect(React.useCallback(() => () => {
    epoch.current++;
    setCard(null);
    setUpgrade(null);
    setIsFree(false);
    setBannerPrompt(false);
  }, []));
  React.useEffect(()=>{if(!reference)return;let active=true;setOptionsError(false);getPlayerPoolOptions().then(value=>{if(active)setOptions(value);}).catch(()=>{if(active)setOptionsError(true);});return()=>{active=false;};},[optionsRetry,!!reference]);
  useFocusEffect(React.useCallback(()=>{
    let active=true;
    setReferenceLoading(true);
    void(async()=>{
      try{
        const me=await getMe();
        if(!active)return;
        setIsFree(me.plan === 'Free');
        const cap = similarResultLimit(me.plan);
        const previousBase = baseLimit.current;
        if (previousBase !== cap) {
          baseLimit.current = cap;
          setLimit(current => previousBase === null ? Math.max(current, cap) : cap);
          if (previousBase !== null) {
            setResults(rows => rows ? rows.slice(0, cap) : null);
            setVisibleCount(count => Math.min(count, cap));
            if (cap < previousBase) setHasMoreCandidates(undefined);
          }
        }
        const sameOwner=referenceOwner.current===me.id;
        if(!sameOwner){setReference(null);setResults(null);setFilters(emptySimilarFilters());setMinAge('');setMaxAge('');setCard(null);epoch.current++;}
        referenceOwner.current=me.id;
        const incoming=route.params?.reference!==handledReference.current?route.params?.reference as SimilarReference|undefined:undefined;
        let selected=incoming ?? (sameOwner?referenceRef.current:undefined) ?? await readSimilarReference(me.id);
        if(!active)return;
        if(!selected){
          const candidates=await searchPlayerPool({name:'Cristiano Ronaldo',limit:10});
          if(!active)return;
          selected=candidates.find(row=>row.player.name.trim().toLowerCase()==='cristiano ronaldo')??null;
          if(!selected)throw new Error('Default reference unavailable');
        }
        if(incoming){handledReference.current=incoming;epoch.current++;setResults(null);setError('');setSearchedKey('');setVisibleCount(3);setFilters(emptySimilarFilters());setMinAge('');setMaxAge('');}
        setReference(selected);void writeSimilarReference(me.id,selected);
      }catch{if(active)setError(tr?'Referans oyuncu yüklenemedi.':'Could not load reference player.');}
      finally{if(active)setReferenceLoading(false);}
    })();
    return()=>{active=false;};
  },[route.params?.reference,route.params?.visitKey]));
  React.useEffect(()=>{if(!reference||!focused)return;let alive=true;setEligibility('checking');getSimilarEligibility(reference.id).then(value=>{if(alive)setEligibility(value.eligible?'eligible':'insufficient');}).catch(()=>{if(alive)setEligibility('error');});return()=>{alive=false;};},[reference?.id,focused,optionsRetry]);
  const criteria:SimilarFilters={...filters,minAge:minAge.trim()?Number(minAge):undefined,maxAge:maxAge.trim()?Number(maxAge):undefined};
  const criteriaValid=similarFiltersValid(criteria)&&(!minAge||/^\d+$/.test(minAge))&&(!maxAge||/^\d+$/.test(maxAge));
  const currentKey=JSON.stringify([reference?.id,criteria]);
  const matchingSearch = !!results && currentKey === searchedKey;
  const reachedLimit = matchingSearch && visibleCount >= results.length;
  const canExpand = reachedLimit && hasMoreCandidates === true && limit < 15;
  const reward = useReportReward(`similar:${searchedKey}`, canExpand ? 'more' : undefined,
    focused && matchingSearch && rewardedEnabled);
  const earnedBatches = reward.unlockedSections.length;
  const hasUnusedReward = baseLimit.current !== null && Math.min(15, baseLimit.current + 3 * earnedBatches) > limit;
  const canWatch = canExpand && reward.available && !hasUnusedReward;
  React.useEffect(() => {
    if (canWatch) reward.prepare('more');
  }, [canWatch, reward]);

  function applyResults(result: Awaited<ReturnType<typeof findSimilarPlayers>>) {
    setResults(result.rows);
    setLimit(result.limit);
    setHasMoreCandidates(result.hasMore);
    setRewardedEnabled(result.rewardedEnabled);
  }

  async function revealRewardedResults(batches: number) {
    if (!reference || !matchingSearch || searchLock.current) return;
    searchLock.current = true;
    setLoading(true);
    setError('');
    const version = ++epoch.current;
    try {
      const result = await findSimilarPlayers(reference.id, criteria, batches);
      if (!mounted.current || version !== epoch.current) return;
      revealNewRows.current = true;
      applyResults(result);
      setVisibleCount(count => nextSimilarCount(count, result.rows.length));
    } catch {
      if (mounted.current && version === epoch.current) {
        setError(tr ? 'Ek oyuncular yüklenemedi. Tekrar deneyebilirsin.' : 'Could not load the additional players. You can try again.');
      }
    } finally {
      searchLock.current = false;
      if (mounted.current) setLoading(false);
    }
  }

  function dismissUnavailable() {
    if (!reward.claimUnavailableReward()) return;
    setUpgrade(null);
    void revealRewardedResults(earnedBatches + 1);
  }

  async function watchForMore() {
    const version = epoch.current;
    const section = `batch-${earnedBatches + 1}`;
    if (!await reward.watch('more', section, () => upgradeRef.current !== null && epoch.current === version) || epoch.current !== version) return;
    setUpgrade(null);
    await revealRewardedResults(earnedBatches + 1);
  }
  async function search(){
    if(!reference||eligibility!=='eligible'||!criteriaValid||searchLock.current)return;
    searchLock.current=true;setLoading(true);setError('');const version=++epoch.current,source=reference.id,input=criteria,key=currentKey;
    try{await ads.run('similarPlayersSearch',async()=>{const value=await findSimilarPlayers(source,input,matchingSearch ? earnedBatches : 0);if(mounted.current&&version===epoch.current){applyResults(value);setVisibleCount(3);setSearchedKey(key);}});}
    catch(reason){if(mounted.current&&version===epoch.current){const message=reason instanceof Error?reason.message:String(reason);setError(message.includes('similarity_source_insufficient')?(tr?'Bu oyuncu için güvenilir benzerlik analizi yapmaya yetecek veri yok.':'This player does not have enough data for reliable similarity analysis.'):(tr?'Benzer oyuncular yüklenemedi. Lütfen tekrar dene.':'Similar players could not be loaded. Please try again.'));}}
    finally{searchLock.current=false;if(mounted.current)setLoading(false);}
  }
  function showMore() {
    if (canExpand && hasUnusedReward) { void revealRewardedResults(earnedBatches); return; }
    const action = similarMoreAction(limit, shown.length, results?.length || 0);
    if (action === 'more') {
      revealNewRows.current = true;
      setVisibleCount(count => nextSimilarCount(count, Math.min(results?.length || 0, limit)));
    } else if (canExpand) {
      setUpgrade(limit === 3 ? 'plus' : 'pro');
    } else if (hasMoreCandidates === false || !matchingSearch) setUpgrade('done');
    else setUpgrade(action);
  }
  function reset(){setFilters(emptySimilarFilters());setMinAge('');setMaxAge('');}
  const showBanner = focused && isFree && !tutorial.active && !!reference && eligibility === 'eligible';
  const shown = (results || []).slice(0, Math.min(visibleCount, limit));
  const busy = loading || ads.busy;
  const advancedCount = Number(!!filters.contractStatus) + Number(!!filters.contractEndDate) + Number(!!filters.loanEndDate);
  const hasFilters = Boolean(filters.nationality.length || filters.league.length || minAge || maxAge || advancedCount);
  const all = tr ? 'Tümü' : 'All';
  const percent = new Intl.NumberFormat(tr ? 'tr-TR' : 'en', { style: 'percent', maximumFractionDigits: 1 });
  const showGuide = (y: number) => scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
  const selectFilters = (field: 'nationality' | 'league', values: string[]) => {
    if (values.length > 50) {
      Alert.alert(tr ? 'Seçim sınırı' : 'Selection limit', tr ? 'En fazla 50 seçenek seçebilirsin.' : 'Select up to 50 options.');
      return;
    }
    setFilters(current => ({ ...current, [field]: values }));
  };

  return (
    <ScrollView ref={scroll} style={s.screen} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <Section title={tr ? 'Referans Oyuncu' : 'Reference Player'} action={reference && (
        <Button testID="similar-change-reference" label={tr ? 'Oyuncu değiştir' : 'Change player'} onPress={() => nav.navigate('Strategy')} />
      )}>
        {reference ? (
          <>
            <Pressable testID="similar-reference-card" accessibilityRole="button"
              accessibilityHint={t('playerCard', 'Player Card')} onPress={() => setCard(reference)}
              style={({ pressed }) => [s.row, pressed && s.selected]}>
              <PlayerIdentity player={reference.player} />
              <Text style={s.actionText}>{t('playerCard', 'Player Card')}</Text>
            </Pressable>
            {eligibility === 'checking' && <ActivityIndicator color={JADE} accessibilityLabel={tr ? 'Oyuncu verisi kontrol ediliyor' : 'Checking player data'} />}
            {eligibility === 'insufficient' && (
              <Text style={s.caption}>{tr ? 'Bu oyuncunun benzerlik analizi için yeterli verisi yok.' : 'This player has insufficient data for similarity analysis.'}</Text>
            )}
            {eligibility === 'error' && (
              <Button label={tr ? 'Veri kontrolünü tekrar dene' : 'Retry data check'} onPress={() => setOptionsRetry(value => value + 1)} />
            )}
          </>
        ) : referenceLoading ? <ActivityIndicator color={JADE} /> : (
          <>
            <Text style={error ? s.error : s.caption}>{error || (tr
              ? 'Bir oyuncu kartındaki Benzeri seçeneğiyle başla.'
              : 'Choose Find Similar on a player card to get started.')}</Text>
            <View style={s.sources}>
              <Button label={tr ? 'Oyuncular' : 'Players'} onPress={() => nav.navigate('Strategy')} />
              <Button label={tr ? 'Portföy' : 'Portfolio'} onPress={() => nav.navigate('Portfolio')} />
              <Button label="ScoutWise Pro" onPress={() => nav.navigate('Chat', { screen: 'ProHome' })} />
            </View>
          </>
        )}
      </Section>
      {eligibility === 'eligible' && (
        <>
          <TutorialPageGuide page="similarPlayers" frame={0} onShow={showGuide} />
          {showBanner && <InlineBannerSlot canLoad tr={tr} onClose={() => setBannerPrompt(true)} />}
          <PortfolioFilters
            title={t('similarPlayersFiltersTitle')}
            active={hasFilters}
            clearDisabled={busy}
            onClear={reset}
            advancedCount={advancedCount}
            advanced={
              <>
                <ContractStatusFilter aligned value={filters.contractStatus} disabled={busy}
                  onChange={value => setFilters(current => ({ ...current, contractStatus: value, loanEndDate: value === 'permanent' ? '' : current.loanEndDate }))} />
                <View style={pairColumns ? s.filterPair : s.stack}>
                  <View style={s.filterCell}>
                    <ContractDateFilter aligned testID="similar-contract-expiry"
                      label={tr ? 'Bonservis bitişi' : 'Contract expiry'} value={filters.contractEndDate} disabled={busy}
                      onChange={value => setFilters(current => ({ ...current, contractEndDate: value }))} />
                  </View>
                  <View style={s.filterCell}>
                    <ContractDateFilter aligned testID="similar-loan-expiry"
                      label={tr ? 'Kiralık bitişi' : 'Loan expiry'} value={filters.loanEndDate}
                      disabled={busy || filters.contractStatus === 'permanent'}
                      onChange={value => setFilters(current => ({ ...current, loanEndDate: value }))} />
                  </View>
                </View>
              </>
            }
            footer={<Button testID="similar-search" primary
              label={loading ? (tr ? 'Benzer oyuncular aranıyor…' : 'Finding similar players…') : (tr ? 'Benzer Oyuncuları Bul' : 'Find Similar Players')}
              disabled={!criteriaValid || busy} onPress={() => { Keyboard.dismiss(); void search(); }} />}
          >
            <View style={pairColumns ? s.filterPair : s.stack}>
              <PortfolioSelectionField testID="similar-nationality" label={tr ? 'Ülke / Uyruk' : 'Country / Nationality'}
                placeholder={all} options={[...new Set([...(options?.nationalities ?? []), ...filters.nationality])]}
                value={filters.nationality} disabled={busy} onChange={values => selectFilters('nationality', values)} />
              <PortfolioSelectionField testID="similar-league" label={tr ? 'Lig' : 'League'}
                placeholder={all} options={[...new Set([...(options?.leagues ?? []), ...filters.league])]}
                value={filters.league} disabled={busy} onChange={values => selectFilters('league', values)} />
            </View>
            <View style={s.field}>
              <Text style={s.fieldLabel}>{tr ? 'Yaş' : 'Age'}</Text>
              <View style={s.range}>
                <TextInput testID="similar-min-age" accessibilityLabel={tr ? 'Minimum yaş' : 'Minimum age'} keyboardType="number-pad"
                  value={minAge} onChangeText={setMinAge} placeholder="Min" placeholderTextColor={MUTED} style={s.input} editable={!busy} maxLength={2} />
                <TextInput testID="similar-max-age" accessibilityLabel={tr ? 'Maksimum yaş' : 'Maximum age'} keyboardType="number-pad"
                  value={maxAge} onChangeText={setMaxAge} placeholder={tr ? 'Maks' : 'Max'} placeholderTextColor={MUTED} style={s.input} editable={!busy} maxLength={2} />
              </View>
            </View>
            {!criteriaValid && <Text style={s.error}>{tr ? 'Yaş aralığı 14–60 olmalı ve minimum yaş maksimumu geçmemeli.' : 'Use ages from 14 to 60, with the minimum no greater than the maximum.'}</Text>}
            {optionsError && <Button label={tr ? 'Filtre seçeneklerini yeniden yükle' : 'Reload filter options'} disabled={busy} onPress={() => setOptionsRetry(value => value + 1)} />}
          </PortfolioFilters>
          <TutorialPageGuide page="similarPlayers" frame={1} onShow={showGuide} />
          {(results !== null || loading || !!error) && (
            <Section title={t('similarPlayersResultsTitle')} action={shown.length > 0 && (
              <Text style={s.caption}>{shown.length} / {Math.min(results?.length ?? 0, limit)}</Text>
            )}>
              {results && !matchingSearch && <Text style={s.caption}>{tr ? 'Mevcut sonuçlar önceki aramaya ait.' : 'These results are from the previous search.'}</Text>}
              {!!error && (
                <View style={s.stack}>
                  <Text style={s.error}>{error}</Text>
                  <Button label={tr ? 'Tekrar Dene' : 'Retry'} disabled={busy} onPress={() => void search()} />
                </View>
              )}
              {loading ? <ActivityIndicator color={JADE} style={s.resultsLoading} /> : shown.length > 0 ? (
                <ScrollView ref={resultScroll} onContentSizeChange={() => {
                  if (revealNewRows.current) {
                    revealNewRows.current = false;
                    resultScroll.current?.scrollToEnd({ animated: true });
                  }
                }} nestedScrollEnabled bounces={false} keyboardShouldPersistTaps="handled"
                  style={{ maxHeight: portfolioViewportHeight(height) }} contentContainerStyle={s.resultList}>
                  {shown.map((match, index) => (
                    <Pressable key={match.entry.id} testID={`similar-result-${index + 1}`} accessibilityRole="button"
                      onPress={() => setCard(match.entry)} style={({ pressed }) => [s.row, (card?.id === match.entry.id || pressed) && s.selected]}>
                      <View style={s.resultIdentity}>
                        <PlayerIdentity player={match.entry.player} />
                        <Text style={s.caption}>{tr ? 'Ortak veri kapsamı' : 'Shared data coverage'} · {percent.format(match.coverage / 100)}</Text>
                      </View>
                      <View style={[s.scoreTile, index === 0 && s.scoreLeading]}>
                        <Text style={s.score}>{percent.format(match.similarity / 100)}</Text>
                        <Text style={s.caption}>{tr ? 'Benzerlik' : 'Similarity'}</Text>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
              ) : !error && (
                <Text style={s.caption}>{tr ? 'Bu kriterlere uyan benzer oyuncu bulunamadı.' : 'No similar players meet these criteria.'}</Text>
              )}
              {shown.length > 0 && <Button testID="similar-show-more"
                label={tr ? '3 Oyuncu Daha Göster' : 'Show 3 More Players'} disabled={busy} onPress={showMore} />}
            </Section>
          )}
        </>
      )}
      {focused && card && (
        <LeaguePlayerCardModal key={card.id} initialEntry={card} workspace onClose={() => setCard(null)}
          actionsDisabled={busy} renderPlayerCard={card.id === reference?.id ? props => <PlayerCard {...props} hideSimilar /> : undefined} />
      )}
      {focused && upgrade && <SimilarPlayersUpgradeModal required={upgrade} tr={tr} onClose={() => setUpgrade(null)}
        reward={reward} currentLimit={limit} onDismissUnavailable={dismissUnavailable}
        onWatch={canWatch && upgrade !== 'done' ? () => void watchForMore() : undefined} />}
      <BannerAdFreePrompt visible={showBanner && bannerPrompt} tr={tr} onClose={() => setBannerPrompt(false)} />
      {ads.fallback}
    </ScrollView>
  );
}

const getModuleTheme = createThemedStyles(({ BG, CARD, CONTROL_LINE, DANGER, JADE, LINE, MUTED, PANEL, SELECTED, TEXT }) => ({
  JADE,
  MUTED,
  s: StyleSheet.create({
    screen: { flex: 1, backgroundColor: BG },
    page: { padding: 14, gap: 12, paddingBottom: 32 },
    frame: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    heading: { minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8, borderBottomWidth: 1, borderColor: LINE },
    title: { flex: 1, color: TEXT, fontSize: 15, fontWeight: '600', paddingVertical: 8 },
    body: { padding: 12, gap: 10 },
    stack: { gap: 10 },
    sources: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 6 },
    primaryButton: { backgroundColor: SELECTED, borderWidth: 1, borderColor: LINE, alignItems: 'center' },
    actionText: { color: JADE, fontSize: 13, fontWeight: '600' },
    disabled: { opacity: 0.5 },
    pressed: { opacity: 0.72 },
    caption: { color: MUTED, fontSize: 12, lineHeight: 17 },
    error: { color: DANGER, fontSize: 12, lineHeight: 17 },
    name: { color: TEXT, fontSize: 14, fontWeight: '700' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: LINE, backgroundColor: CARD, padding: 8, minHeight: 58 },
    selected: { borderColor: JADE, backgroundColor: SELECTED },
    identity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
    identityText: { flex: 1, minWidth: 0, gap: 3 },
    entity: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    entityText: { flexShrink: 1 },
    portrait: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    filterPair: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    filterCell: { flex: 1, minWidth: 0 },
    field: { gap: 4 },
    fieldLabel: { color: MUTED, fontSize: 12, fontWeight: '500' },
    range: { flexDirection: 'row', gap: 8 },
    input: { flex: 1, minHeight: 44, minWidth: 0, paddingHorizontal: 10, borderRadius: 4, borderWidth: 1, borderColor: CONTROL_LINE, color: TEXT, backgroundColor: CARD, fontSize: 14 },
    resultsLoading: { paddingVertical: 16 },
    resultList: { gap: 6 },
    resultIdentity: { flex: 1, minWidth: 0, gap: 5 },
    scoreTile: { minWidth: 72, padding: 6, gap: 2, alignItems: 'center', borderWidth: 1, borderColor: LINE },
    scoreLeading: { backgroundColor: SELECTED, borderColor: JADE },
    score: { color: JADE, fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
  }),
}));
