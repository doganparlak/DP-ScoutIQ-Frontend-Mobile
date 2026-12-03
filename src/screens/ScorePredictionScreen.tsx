import InlineBannerSlot from '@/ads/InlineBannerSlot';
import BannerAdFreePrompt from '@/components/BannerAdFreePrompt';
import LeagueRankingDialog from '@/components/LeagueRankingDialog';
import MatchCrest from '@/components/MatchCrest';
import { sportmonksLeagueImage, sportmonksTeamImage } from '@/utils/sportmonksImages';
import LeagueRulesModal from '@/components/LeagueRulesModal';
import MatchReportActions from '@/components/MatchReportActions';
import PredictionHonorsBadge from '@/components/PredictionHonorsBadge';
import { TutorialPageGuide, useTutorial } from '@/components/Tutorial';
import { matchScore,matchStateLabel,type MatchFixture } from '@/services/matchPool';
import { getAllTimePredictionRankings,getPredictionState,savePredictionEntry,savePredictionNickname,type AllTimePredictionRank,type PredictionFixture,type PredictionPicks,type PredictionState } from '@/services/scorePrediction';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { predictionDateTime,predictionPodiumSummary,predictionWeekLabel } from '@/utils/predictionPresentation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect,useIsFocused,useNavigation } from '@react-navigation/native';
import { Check,ChevronRight } from 'lucide-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator,AppState,InputAccessoryView,Keyboard,KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View,useWindowDimensions } from 'react-native';


type Draft = Record<string, { home: string; away: string }>;
const asDraft = (picks: PredictionPicks): Draft => Object.fromEntries(Object.entries(picks).map(([id, p]) => [id, { home: String(p.home), away: String(p.away) }]));
const draftKey = (state: PredictionState) => `score-prediction.draft.${state.viewerId}.${state.round?.weekStart}`;
const number = (value: number) => Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
const averageNumber = (value: number, tr: boolean) => Number(value).toLocaleString(tr ? 'tr-TR' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const validScore = (value?: string) => typeof value === 'string' && /^\d{1,2}$/.test(value);
const weekLabel = predictionWeekLabel;


function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  const { s } = useThemedStyles(getModuleTheme);
  return <View style={s.frame}>
    <Text accessibilityRole="header" style={s.title}>{title}</Text>
    {children}
  </View>;
}

function Team({ team }: { team: MatchFixture['homeTeam'] }) {
  const { s } = useThemedStyles(getModuleTheme);
  return <View style={s.team}>
    <MatchCrest imageUrl={team.imageUrl} fallback={sportmonksTeamImage(team.id)} size={36} />
    <Text style={s.teamName}>{team.name}</Text>
  </View>;
}

function ScoutWiseBadge({ tr }: { tr: boolean }) {
  const {s} = useThemedStyles(getModuleTheme);
  return <View style={s.scoutWiseBadge}><Text style={s.scoutWiseBadgeText}>{tr ? 'MAÇ ÖNÜ RAPORU' : 'PRE-MATCH REPORT'}</Text></View>;
}

export default function ScorePredictionScreen() {
  const themed = useThemedStyles(getModuleTheme);
  const {s, ACCENT, MUTED} = themed;

  const { i18n } = useTranslation(), tr = i18n.language.startsWith('tr'), nav = useNavigation<any>();
  const { width } = useWindowDimensions();
  const focused = useIsFocused();
  const tutorial = useTutorial();
  const [bannerPrompt, setBannerPrompt] = React.useState(false);
  const [nearbyBanners, setNearbyBanners] = React.useState<Set<string>>(() => new Set());
  const bannerPositions = React.useRef(new Map<string, {top: number; bottom: number}>());
  const viewport = React.useRef({top: 0, height: 0});
  function activateNearbyBanners() {
    const {top, height: visibleHeight} = viewport.current;
    if (!visibleHeight) return;
    const nearby = [...bannerPositions.current].filter(([, position]) =>
      position.top <= top + visibleHeight + 120 && position.bottom >= top - 120);
    if (!nearby.length) return;
    setNearbyBanners(previous => nearby.every(([key]) => previous.has(key)) ? previous
      : new Set([...previous, ...nearby.map(([key]) => key)]));
  }
  const scroll = React.useRef<ScrollView>(null), alive = React.useRef(false), request = React.useRef(0);
  const dirtyIds = React.useRef(new Set<string>()), loadedKey = React.useRef(''), saveLock = React.useRef(false);
  const [data, setData] = React.useState<PredictionState | null>(null);
  const [draft, setDraft] = React.useState<Draft>({});
  const [sent, setSent] = React.useState<Record<string, number>>({});
  React.useEffect(() => {
    const expires = Object.values(sent);
    if (!expires.length) return;
    const timer = setTimeout(() => setSent(current => Object.fromEntries(Object.entries(current).filter(([, expiry]) => expiry > Date.now()))), Math.max(0, Math.min(...expires) - Date.now()));
    return () => clearTimeout(timer);
  }, [sent]);
  const [predictionErrors, setPredictionErrors] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(true), [error, setError] = React.useState('');
  const [week, setWeek] = React.useState<string>(), [nickname, setNickname] = React.useState('');
  const [registering, setRegistering] = React.useState(false), [savingPrediction, setSavingPrediction] = React.useState<number | null>(null);
  const [rules, setRules] = React.useState(false), [ranking, setRanking] = React.useState(false);
  const [rankingTab, setRankingTab] = React.useState<'weekly' | 'allTime'>('weekly');
  const [allTimeSort, setAllTimeSort] = React.useState<'total' | 'average'>('total');
  const [allTimeRows, setAllTimeRows] = React.useState<AllTimePredictionRank[]>([]);
  const [allTimeLoading, setAllTimeLoading] = React.useState(false), [allTimeError, setAllTimeError] = React.useState(false);
  const [allTimeRetry, setAllTimeRetry] = React.useState(0);
  React.useEffect(() => {
    if (!ranking || rankingTab !== 'allTime') return;
    let active = true;
    setAllTimeLoading(true); setAllTimeError(false);
    getAllTimePredictionRankings(allTimeSort).then(rows => { if (active) setAllTimeRows(rows); })
      .catch(() => { if (active) setAllTimeError(true); })
      .finally(() => { if (active) setAllTimeLoading(false); });
    return () => { active = false; };
  }, [ranking, rankingTab, allTimeSort, data?.viewerId, allTimeRetry]);
  const allTimeLeaderboard = allTimeRows;

  const [now, setNow] = React.useState(Date.now()), [offset, setOffset] = React.useState(0);

  const load = React.useCallback(async () => {
    if (saveLock.current) return;
    const version = ++request.current;
    try {
      const next = await getPredictionState(week);
      const key = draftKey(next), changed = key !== loadedKey.current;
      const restored: Draft = {};
      if (changed) {
        try {
          const raw = await AsyncStorage.getItem(key), parsed = raw ? JSON.parse(raw) : null;
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            const ids = new Set(next.round?.fixtures.map(f => String(f.fixtureId)));
            for (const [id, pick] of Object.entries(parsed)) {
              const p = pick as { home?: unknown; away?: unknown };
              if (ids.has(id) && p && typeof p.home === 'string' && typeof p.away === 'string' && /^\d{0,2}$/.test(p.home) && /^\d{0,2}$/.test(p.away)) restored[id] = { home: p.home, away: p.away };
            }
          }
        } catch { /* The server copy still works when local storage is unavailable. */ }
      }
      if (!alive.current || version !== request.current || saveLock.current) return;
      if (changed) {
        dirtyIds.current = new Set(Object.keys(restored));
        setDraft({ ...asDraft(next.entry?.picks ?? {}), ...restored });
        setPredictionErrors({});
        setSent({});
      } else {
        setDraft(current => {
          const merged = asDraft(next.entry?.picks ?? {});
          for (const id of dirtyIds.current) if (current[id]) merged[id] = current[id];
          return merged;
        });
      }
      loadedKey.current = key;
      setData(next); setOffset(Date.parse(next.serverNow) - Date.now()); setError('');
    } catch {
      if (alive.current && version === request.current) setError(tr ? 'Bilgiler yüklenemedi. Lütfen yeniden dene.' : 'Could not load the competition. Please retry.');
    } finally {
      if (alive.current && version === request.current) setLoading(false);
    }
  }, [week, tr]);

  useFocusEffect(React.useCallback(() => {
    alive.current = true; void load();
    const poll = setInterval(() => { if (AppState.currentState === 'active') void load(); }, 60000);
    const clock = setInterval(() => setNow(Date.now()), 1000);
    const listener = AppState.addEventListener('change', state => { if (state === 'active') void load(); });
    return () => { alive.current = false; request.current++; clearInterval(poll); clearInterval(clock); listener.remove(); setRules(false); setRanking(false); };
  }, [load]));

  React.useEffect(() => {
    if (!data?.round || loadedKey.current !== draftKey(data)) return;
    const pending = Object.fromEntries(Object.entries(draft).filter(([id]) => dirtyIds.current.has(id)));
    void AsyncStorage.setItem(draftKey(data), JSON.stringify(pending)).catch(() => {});
  }, [draft, data?.round?.id, data?.viewerId]);

  const round = data?.round, entry = data?.entry, fixtures = round?.fixtures ?? [];
  const showBanners = focused && data?.tier === 'free' && !tutorial.active && fixtures.length > 0;
  const renderBanner = (placement: string) => {
    const key = `${round?.id}:${placement}`;
    return <View key={key} onLayout={({nativeEvent: {layout}})=>{
      bannerPositions.current.set(key, {top: layout.y, bottom: layout.y + layout.height});
      activateNearbyBanners();
    }}>
      <InlineBannerSlot canLoad={nearbyBanners.has(key)} tr={tr} onClose={()=>setBannerPrompt(true)}/>
    </View>;
  };
  const viewerTier = entry?.tier ?? data?.tier ?? 'free';
  const startingPoints = viewerTier === 'pro' ? 4 : viewerTier === 'plus' ? 2 : 0;
  const eligible = fixtures.filter(f => f.predictionStatus !== 'excluded');
  const savedCount = eligible.filter(f => entry?.picks[String(f.fixtureId)]).length;
  const remaining = round?.deadline ? Math.max(0, Date.parse(round.deadline) - (now + offset)) : 0;
  const locked = loading || !round?.deadline || remaining <= 0 || round.status !== 'open';
  const mine = data?.leaderboard.find(row => row.isYou);
  const secondsLeft = Math.floor(remaining / 1000);
  const clockParts = [
    { label: tr ? 'Gün' : 'Days', value: Math.floor(secondsLeft / 86400) },
    { label: tr ? 'Saat' : 'Hours', value: Math.floor(secondsLeft % 86400 / 3600) },
    { label: tr ? 'Dakika' : 'Minutes', value: Math.floor(secondsLeft % 3600 / 60) },
    { label: tr ? 'Saniye' : 'Seconds', value: secondsLeft % 60 },
  ];

  function edit(id: string, side: 'home' | 'away', value: string) {
    dirtyIds.current.add(id);
    setSent(current => { const next = { ...current }; delete next[id]; return next; });
    setPredictionErrors(current => ({ ...current, [id]: '' }));
    setDraft(current => ({ ...current, [id]: { home: current[id]?.home ?? '', away: current[id]?.away ?? '', [side]: value.replace(/\D/g, '').slice(0, 2) } }));
  }
  async function register() {
    if (registering || nickname.trim().length < 2) return;
    setRegistering(true);
    try { await savePredictionNickname(nickname.trim()); if (alive.current) await load(); }
    catch (reason) {
      if (alive.current) setError(String(reason).toLowerCase().includes('already taken') ? (tr ? 'Bu takma ad kullanılıyor. Başka bir ad seç.' : 'This nickname is taken. Choose another.') : (tr ? 'Takma ad kaydedilemedi. 2–24 karakter kullan.' : 'Could not save nickname. Use 2–24 characters.'));
    } finally { if (alive.current) setRegistering(false); }
  }
  async function submitPrediction(fixture: PredictionFixture) {
    const id = String(fixture.fixtureId), value = draft[id];
    if (!round || locked || saveLock.current || !data?.nickname || !validScore(value?.home) || !validScore(value?.away)) return;
    let succeeded = false;
    Keyboard.dismiss();
    saveLock.current = true; request.current++; setSavingPrediction(fixture.fixtureId); setPredictionErrors(current => ({ ...current, [id]: '' }));
    try {
      const result = await savePredictionEntry(round.id, { [id]: { home: Number(value.home), away: Number(value.away) } }, true);
      if (!alive.current) return;
      succeeded = true;
      dirtyIds.current.delete(id);
      setData(current => current ? { ...current, entry: result } : current);
      setDraft(current => ({ ...current, [id]: { home: String(result.picks[id].home), away: String(result.picks[id].away) } }));
      setSent(current => ({ ...current, [id]: Date.now() + 2400 }));
    } catch (reason) {
      if (alive.current) setPredictionErrors(current => ({ ...current, [id]: String(reason).includes('PREDICTIONS_CLOSED') ? (tr ? 'Tahmin süresi sona erdi. Kayıtlı tahminlerin korunuyor.' : 'Predictions are closed. Your saved scores are kept.') : (tr ? 'Tahmin kaydedilemedi. Lütfen yeniden dene.' : 'Could not save your prediction. Please retry.') }));
    } finally {
      saveLock.current = false;
      if (alive.current) { setSavingPrediction(null); if (succeeded) void load(); }
    }
  }
  function openPlans() { nav.navigate('Profile', { screen: 'ManagePlan' }); }
  function matchActions(fixture: PredictionFixture) {
    return <MatchReportActions fixture={fixture} favorites={data?.favorites ?? []} tr={tr} onOpenPlans={openPlans} portfolio strictPhase scoutWisePredicted={fixture.scoutWisePredicted} topSpacing={width < 380 ? 8 : 10} />;
  }
  function predictionForm(fixture: PredictionFixture) {
    const id = String(fixture.fixtureId), saved = entry?.picks[id];
    const matchPoints = entry?.matchPoints[id];
    const hasMatchPoints = typeof matchPoints === 'number';
    const showMatchPoints = fixture.predictionStatus === 'finished' || hasMatchPoints;
    const value = locked && saved ? { home: String(saved.home), away: String(saved.away) } : draft[id] ?? { home: '', away: '' };
    const isSaving = savingPrediction === fixture.fixtureId;
    const disabled = locked || savingPrediction !== null || !data?.nickname || !validScore(value.home) || !validScore(value.away);
    if (fixture.predictionStatus === 'excluded') return <View style={s.prediction}><Text style={s.caption}>{tr ? 'Bu maç haftanın puanlamasından çıkarıldı.' : 'This match is excluded from this week’s scoring.'}</Text></View>;
    return <View style={s.prediction}>
      <View style={s.row}>
        <Text style={[s.predictionLabel, { flex: 1 }]}>{saved ? (tr ? 'Güncel Tahminin' : 'Your Current Prediction') : (tr ? 'Skor Tahminin' : 'Your Score Prediction')}</Text>
      </View>
      {(saved || !locked) && <>
        <View style={s.scoreEditor}>
          <View style={s.scoreSide}><TextInput accessibilityLabel={`${fixture.homeTeam.name} ${tr ? 'gol tahmini' : 'predicted goals'}`} keyboardType='number-pad' inputMode='numeric' returnKeyType='done' onSubmitEditing={Keyboard.dismiss} inputAccessoryViewID={Platform.OS === 'ios' ? 'prediction-score-keyboard' : undefined} maxLength={2} editable={!locked && !isSaving} placeholder='' placeholderTextColor={MUTED} value={value.home} onChangeText={v => edit(id, 'home', v)} style={s.scoreInput} selectTextOnFocus /></View>
          <Text style={s.editorDash}>–</Text>
          <View style={s.scoreSide}><TextInput accessibilityLabel={`${fixture.awayTeam.name} ${tr ? 'gol tahmini' : 'predicted goals'}`} keyboardType='number-pad' inputMode='numeric' returnKeyType='done' onSubmitEditing={Keyboard.dismiss} inputAccessoryViewID={Platform.OS === 'ios' ? 'prediction-score-keyboard' : undefined} maxLength={2} editable={!locked && !isSaving} placeholder='' placeholderTextColor={MUTED} value={value.away} onChangeText={v => edit(id, 'away', v)} style={s.scoreInput} selectTextOnFocus /></View>
        </View>
        {!locked && <Pressable accessibilityRole='button' disabled={disabled} onPress={() => void submitPrediction(fixture)} style={[s.primary, disabled && s.disabled]}>
          {isSaving ? <ActivityIndicator color={ACCENT} /> : sent[id] ? <Check size={17} color={ACCENT} /> : null}
          <Text accessibilityLiveRegion='polite' style={s.actionText}>{sent[id] ? (tr ? 'Gönderildi' : 'Submitted') : (tr ? 'Tahmin Gönder' : 'Submit Prediction')}</Text>
        </Pressable>}
        {!!predictionErrors[id] && <Text style={s.error}>{predictionErrors[id]}</Text>}
        {!data?.nickname && <Text style={s.caption}>{tr ? 'Tahmin göndermek için önce takma adını belirle.' : 'Choose your nickname before submitting a prediction.'}</Text>}
      </>}
      {!saved && locked && <Text style={s.caption}>{tr ? 'Bu maç için kayıtlı tahminin yok.' : 'You have no saved prediction for this match.'}</Text>}
      {showMatchPoints && <View style={s.matchPointsRow}><View style={{ flex: 1, gap: 4 }}><Text style={s.predictionLabel}>{tr ? 'Bu Maçtan Kazandığın Puan' : 'Points Earned From This Match'}</Text>{!saved && <Text style={s.caption}>{tr ? 'Bu maça tahmin göndermedin.' : 'You did not submit a prediction for this match.'}</Text>}</View><Text style={[s.matchPoints, { color: ACCENT }]}>{matchPoints ?? 0}</Text></View>}
    </View>;
  }
  const ruleLines = tr ? [
    "Çekim salı günü yapılır; cuma–pazartesi maçları seçilir. Toplam 10 maç yoksa yarışma açılmaz.",
    "Tam skor 5 puan kazandırır. Tam skor tutmazsa doğru sonuç 2, doğru gol farkı 1 ve doğru tahmin edilen her takımın gol sayısı 1 puan kazandırır. Gol farkının yönü de doğru olmalı.",
    "Maç 3–1 biterse tahmin örnekleri:\n• 3–1 → 5 puan: tam skor.\n• 2–0 → 3 puan: doğru sonuç (2) + doğru gol farkı (1).\n• 3–0 → 3 puan: doğru sonuç (2) + ev sahibi golü (1).\n• 2–1 → 3 puan: doğru sonuç (2) + deplasman golü (1).\n• 1–0 → 2 puan: yalnızca doğru sonuç.\n• 3–3 → 1 puan: yalnızca ev sahibi golü.\n• 0–1 → 1 puan: yalnızca deplasman golü.\n• 0–2 → 0 puan: hiçbir koşul tutmadı.",
    "Plus haftaya +2, Pro +4 sabit puanla başlar. Bu puanlar maç puanlarına eklenir.",
    "İstediğin maçlara ayrı ayrı tahmin gönderebilir, ilk maçın başlama saatine kadar düzenleyip yeniden gönderebilirsin. Son gönderdiğin skor geçerlidir.",
    "Ertelenen, iptal edilen, oynanmayan veya yarıda kalan maçlar puanlamadan çıkarılır. Yerlerine yeni maç eklenmez.",
    "Toplam puan eşitse önce Pro, sonra Plus öne geçer. Aynı üyelikte son tahmin gönderimini daha erken yapan kazanır.",
  ] : [
    "The draw opens on Tuesday for Friday–Monday matches. A competition opens only when 10 matches are available.",
    "An exact score earns 5 points. Otherwise, the correct result earns 2, the correct goal difference earns 1, and each correctly predicted team goal total earns 1 point. The goal difference must have the correct direction.",
    "If the match ends 3–1, example predictions are:\n• 3–1 → 5 points: exact score.\n• 2–0 → 3 points: correct result (2) + goal difference (1).\n• 3–0 → 3 points: correct result (2) + home team goals (1).\n• 2–1 → 3 points: correct result (2) + away team goals (1).\n• 1–0 → 2 points: correct result only.\n• 3–3 → 1 point: home team goals only.\n• 0–1 → 1 point: away team goals only.\n• 0–2 → 0 points: no scoring condition matched.",
    "Plus starts each week with +2 fixed points and Pro with +4. These are added to match points.",
    "Submit predictions for any matches individually. Edit and resubmit until the earliest kickoff. Your latest submitted score counts.",
    "Postponed, cancelled, unplayed or abandoned matches are excluded from scoring and are not replaced.",
    "At equal total points, Pro ranks first, followed by Plus. Within the same tier, the earlier last prediction submission wins.",
  ];

  return <>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView testID='prediction-workspace' ref={scroll} style={s.page} contentContainerStyle={s.pageContent} keyboardShouldPersistTaps='handled' keyboardDismissMode='on-drag'
      onLayout={event=>{
        viewport.current.height = event.nativeEvent.layout.height;
        if (showBanners) activateNearbyBanners();
      }}
      onScroll={event=>{
        viewport.current.top = event.nativeEvent.contentOffset.y;
        if (showBanners) activateNearbyBanners();
      }}
      scrollEventThrottle={64}>
      <View style={s.content}>
        <TutorialPageGuide page='scorePrediction' frame={0} onShow={y => scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true })} />
        <View style={s.hero}>
          <View style={s.heading}>
            <View style={s.headingCopy}>
              <Text accessibilityRole="header" style={s.title}>{tr ? 'Haftanın Yarışması' : 'Weekly Competition'}</Text>
              {round && <Text style={s.caption}>{weekLabel(round.weekStart, tr)} {tr ? 'Haftası' : 'Week'}</Text>}
            </View>
            <Pressable testID="prediction-rules-open" accessibilityRole="button" onPress={() => setRules(true)} style={s.textButton}>
              <Text style={s.secondaryText}>{tr ? 'Kurallar' : 'Rules'}</Text>
            </Pressable>
          </View>
          {!!data?.nickname && <View style={s.identityRow}>
            <Text style={s.identityText}>{data.nickname}</Text>
            <Text style={s.caption}>{viewerTier === 'free' ? (tr ? 'Ücretsiz' : 'Free') : viewerTier === 'pro' ? 'Pro' : 'Plus'}</Text>
          </View>}
          <PredictionHonorsBadge wins={data?.championships ?? 0} secondPlaces={data?.secondPlaces ?? 0} thirdPlaces={data?.thirdPlaces ?? 0} />
          {!!round?.deadline && <View style={s.clockPanel}>
            <View style={s.heading}>
              <Text style={s.caption}>{remaining > 0 ? (tr ? 'Tahmin için kalan süre' : 'Time left to predict') : (tr ? 'Tahminler kapandı' : 'Predictions closed')}</Text>
              {remaining > 0 && <Text style={s.clockValue} accessibilityLabel={clockParts.map(part => `${part.value} ${part.label}`).join(' ')}>
                {clockParts[0].value > 0 && `${clockParts[0].value}${tr ? 'g' : 'd'} `}{clockParts.slice(1).map(part => String(part.value).padStart(2, '0')).join(':')}
              </Text>}
            </View>
            <Text style={s.caption}>{tr ? 'Son tarih' : 'Deadline'} · {predictionDateTime(round.deadline, tr)}</Text>
          </View>}
          {!!round && !!eligible.length && <View style={s.heroStats}>
            <View style={s.heroStat}><Text style={s.statValue}>{savedCount}/{eligible.length}</Text><Text style={s.caption}>{tr ? 'Tahmin' : 'Predictions'}</Text></View>
            <View style={s.heroStat}><Text style={s.statValue}>{number(entry?.totalPoints ?? startingPoints)}</Text><Text style={s.caption}>{tr ? 'Puan' : 'Points'}</Text></View>
            {mine && <View style={s.heroStat}><Text style={s.statValue}>{mine.rank}</Text><Text style={s.caption}>{tr ? 'Sıra' : 'Rank'}</Text></View>}
          </View>}
          <Pressable testID="prediction-rankings-open" accessibilityRole="button" onPress={() => { setRankingTab('weekly'); setAllTimeSort('total'); setRanking(true); void load(); }} style={s.rankingButton}>
            <Text style={[s.actionText, { flex: 1, textAlign: 'left' }]}>{tr ? 'Sıralamaları Gör' : 'View Rankings'}</Text>
            <ChevronRight size={17} color={ACCENT} />
          </Pressable>
          {!!data?.weeks.length && data.weeks.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.weeks}>
            {data.weeks.map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: round?.weekStart === value }}
              disabled={savingPrediction !== null} onPress={() => { if (value === round?.weekStart) return; setLoading(true); setWeek(value); }}
              style={[s.weekChip, round?.weekStart === value && s.ownRank]}>
              <Text style={[s.caption, round?.weekStart === value && { color: ACCENT }]}>{weekLabel(value, tr)}</Text>
            </Pressable>)}
          </ScrollView>}
        </View>
        <TutorialPageGuide page='scorePrediction' frame={1} onShow={y => scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true })} />
        {loading && !data && <ActivityIndicator color={ACCENT} style={{ padding: 24 }} />}
        {!!error && <View style={s.notice}><Text style={s.error}>{error}</Text><Pressable onPress={() => void load()} accessibilityRole='button'><Text style={s.actionText}>{tr ? 'Yeniden Dene' : 'Retry'}</Text></Pressable></View>}
        {data && !data.nickname && <Frame title={tr ? 'Takma Adını Belirle' : 'Choose Your Nickname'}>
          <Text style={s.caption}>{tr ? 'Bir kez seç; Günün Oyuncu Keşfi Sorusu ve Skor Tahmin Ligi’nde aynı adı kullan.' : 'Choose once. Use the same name in Daily Scout Challenge and Score Prediction League.'}</Text>
          <TextInput accessibilityLabel={tr ? 'Takma ad' : 'Nickname'} autoCapitalize='none' value={nickname} onChangeText={setNickname} maxLength={24} placeholder={tr ? 'Takma adın' : 'Your nickname'} placeholderTextColor={MUTED} style={s.nicknameInput} />
          <Pressable accessibilityRole='button' disabled={registering || nickname.trim().length < 2} onPress={() => void register()} style={[s.primary, (registering || nickname.trim().length < 2) && s.disabled]}>{registering ? <ActivityIndicator color={ACCENT} /> : null}<Text style={s.actionText}>{tr ? 'Takma Adı Kaydet' : 'Save Nickname'}</Text></Pressable>
        </Frame>}
        {showBanners && renderBanner('before-fixtures')}
        <Text accessibilityRole="header" style={s.sectionTitle}>{tr ? 'Haftanın Maçları' : 'This Week’s Matches'}</Text>
        {!loading && !error && !fixtures.length && <View style={s.emptyCard}>
          <Text style={s.emptyText}>{round?.status === 'unavailable'
            ? (tr ? 'Bu hafta yeterli maç bulunamadığı için yarışma açılmadı. Yeni çekim salı günü hazırlanır.' : 'This week’s competition did not open because there were not enough eligible matches. The next draw is prepared on Tuesday.')
            : (tr ? 'Cuma–pazartesi fikstürü hazırlanıyor. Uygun 10 maç bulunduğunda yarışma açılır.' : 'The Friday–Monday fixture pool is being prepared. The competition opens when 10 eligible matches are available.')}</Text>
        </View>}
        {fixtures.map((fixture, index) => <React.Fragment key={fixture.fixtureId}>
          <View style={s.frame} testID={`prediction-fixture-${fixture.fixtureId}`}>
            <View style={s.matchHeading}>
              <MatchCrest imageUrl={fixture.league.imageUrl} fallback={sportmonksLeagueImage(fixture.league.id)} size={20} league />
              <View style={s.headingCopy}>
                <Text style={s.league}>{[fixture.country.name, fixture.league.name].filter(Boolean).join(' · ')}</Text>
                <Text style={s.caption}>{predictionDateTime(fixture.startingAt, tr)}</Text>
              </View>
              <Text style={s.stateText}>{matchStateLabel(fixture, tr)}</Text>
            </View>
            <View style={s.teams}>
              <Team team={fixture.homeTeam} />
              {!!matchScore(fixture) && <Text style={s.matchScore}>{matchScore(fixture)}</Text>}
              <Team team={fixture.awayTeam} />
            </View>
            {predictionForm(fixture)}
            {matchActions(fixture)}
          </View>
        {showBanners && (index + 1) % 2 === 0 && index < 8 && index + 1 < fixtures.length && renderBanner(`after-${index + 1}`)}
        </React.Fragment>)}
        {!!entry?.submittedAt && <View style={s.savedFooter}><Check size={16} color={ACCENT} /><View style={{ flex: 1, gap: 4 }}><Text style={s.footerTitle}>{tr ? 'Tahminlerin Güvende' : 'Your Predictions Are Saved'}</Text><Text style={s.caption}>{locked ? (tr ? 'Kayıtlı skorlarınla haftanın sonuçlarını takip et.' : 'Follow this week’s results with your saved scores.') : (tr ? 'Son tarihe kadar düzenleyip yeniden gönderebilirsin.' : 'Edit and resubmit until the deadline.')}</Text></View></View>}
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
    <BannerAdFreePrompt visible={showBanners && bannerPrompt} tr={tr} onClose={()=>setBannerPrompt(false)} onOpenPlans={openPlans}/>
    {Platform.OS === 'ios' && <InputAccessoryView nativeID='prediction-score-keyboard'><View style={s.keyboardBar}><Pressable accessibilityRole='button' onPress={Keyboard.dismiss} style={s.keyboardDone}><Text style={s.actionText}>{tr ? 'Tamam' : 'Done'}</Text></Pressable></View></InputAccessoryView>}
    <LeagueRankingDialog testID="prediction-rankings" visible={ranking} tr={tr}
      week={round ? weekLabel(round.weekStart, tr) : undefined} period={rankingTab} sort={allTimeSort}
      onPeriod={setRankingTab} onSort={setAllTimeSort} onClose={() => setRanking(false)}
      note={rankingTab === 'allTime'
        ? (tr ? 'Birincilik 3, ikincilik 2, üçüncülük 1 puan.' : 'First place 3, second place 2, third place 1 point.')
        : round?.status === 'settled'
          ? (tr ? 'Haftanın sıralaması kesinleşti.' : 'This week’s rankings are final.')
          : (tr ? 'Tamamlanan maçlarla puanlar güncellenir.' : 'Points update as matches finish.')}
      footer={rankingTab === 'weekly' && !!entry?.submittedAt && <View style={s.scoreSummary}>
        {[{ label: tr ? 'Maç Puanı' : 'Match Points', value: entry.basePoints },
          { label: tr ? 'Üyelik Puanı' : 'Membership Points', value: entry.bonusPoints },
          { label: tr ? 'Toplam' : 'Total', value: entry.totalPoints }].map(item => <View key={item.label} style={s.summaryCell}>
            <Text style={s.caption}>{item.label}</Text><Text style={s.summaryValue}>{number(item.value)}</Text>
          </View>)}
      </View>}>
      {rankingTab === 'allTime' ? (
        allTimeLoading ? <ActivityIndicator color={ACCENT} style={{ padding: 24 }} /> : allTimeError
          ? <Pressable accessibilityRole="button" onPress={() => setAllTimeRetry(value => value + 1)} style={s.emptyCard}><Text style={s.error}>{tr ? 'Sıralama yüklenemedi. Yeniden dene.' : 'Could not load rankings. Retry.'}</Text></Pressable>
          : !allTimeLeaderboard.length ? <Text style={s.emptyText}>{tr ? 'Kesinleşmiş derece henüz yok.' : 'No finalized podium finishes yet.'}</Text>
          : allTimeLeaderboard.map(row => <View key={row.rank} style={[s.rankRow, row.isYou && s.ownRank]}>
            <Text style={s.rank}>{row.rank}</Text>
            <View style={s.rankCopy}>
              <Text style={s.rankName}>{row.nickname}{row.isYou ? (tr ? ' · Sen' : ' · You') : ''}</Text>
              {row.isScoutWise && <ScoutWiseBadge tr={tr} />}
              <Text style={s.caption}>{tr ? `${row.weeksParticipated} hafta` : `${row.weeksParticipated} weeks`}</Text>
              <Text style={s.caption}>{predictionPodiumSummary(row, tr)}</Text>
            </View>
            <View style={s.rankScore}><Text style={s.rankPoints}>{allTimeSort === 'average' ? averageNumber(row.averagePoints, tr) : number(row.totalPoints)}</Text>
              <Text style={s.caption}>{allTimeSort === 'average' ? (tr ? 'puan/hafta' : 'pts/week') : (tr ? 'puan' : 'pts')}</Text>
            </View>
          </View>)
      ) : !data?.leaderboard.length ? <Text style={s.emptyText}>{tr ? 'Henüz gönderilmiş tahmin yok.' : 'No predictions have been submitted yet.'}</Text>
        : data.leaderboard.map(row => <View key={row.rank} style={[s.rankRow, row.isYou && s.ownRank]}>
          <Text style={s.rank}>{row.rank}</Text>
          <View style={s.rankCopy}>
            <Text style={s.rankName}>{row.nickname}{row.isYou ? (tr ? ' · Sen' : ' · You') : ''}</Text>
            {row.isScoutWise ? <ScoutWiseBadge tr={tr} /> : <Text style={s.caption}>{row.tier === 'free' ? (tr ? 'Ücretsiz' : 'Free') : row.tier === 'pro' ? 'Pro' : 'Plus'}</Text>}
          </View>
          <View style={s.rankScore}>
            <Text style={[s.rankPoints, row.isYou && { color: ACCENT }]}>{number(row.totalPoints)} <Text style={s.caption}>{tr ? 'puan' : 'pts'}</Text></Text>
            {row.bonusPoints > 0 && <Text style={s.caption}>{number(row.basePoints)} + {number(row.bonusPoints)}</Text>}
          </View>
        </View>)}
    </LeagueRankingDialog>
    <LeagueRulesModal visible={rules} onClose={() => setRules(false)} lines={ruleLines}/>
  </>;
}


const getModuleTheme = createThemedStyles(({ BG, CARD, CONTROL_LINE, DANGER, JADE: ACCENT, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT }: ThemeColors) => ({
  ACCENT, MUTED,
  s: StyleSheet.create({
    page: { flex: 1, backgroundColor: BG },
    pageContent: { padding: 14, paddingBottom: 36 },
    content: { width: '100%', maxWidth: 720, alignSelf: 'center', gap: 12 },
    frame: { padding: 12, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL, gap: 10 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    caption: { color: MUTED, fontSize: 12, lineHeight: 18, flexShrink: 1 },
    hero: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL, padding: 12, gap: 10 },
    heading: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'space-between' },
    headingCopy: { flex: 1, minWidth: 0, gap: 3 },
    title: { color: TEXT, fontSize: 16, fontWeight: '600', flexShrink: 1 },
    sectionTitle: { color: TEXT, fontSize: 16, fontWeight: '600', paddingHorizontal: 2, marginTop: 2 },
    textButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
    secondaryText: { color: MUTED, fontSize: 13, fontWeight: '600' },
    identityRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 8 },
    identityText: { color: TEXT, fontSize: 13, fontWeight: '600', flexShrink: 1 },
    clockPanel: { backgroundColor: CARD, borderWidth: 1, borderColor: LINE, padding: 10, gap: 4 },
    clockValue: { color: ACCENT, fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
    keyboardBar: { backgroundColor: PANEL, borderTopWidth: 1, borderTopColor: LINE, alignItems: 'flex-end', paddingHorizontal: 12 },
    keyboardDone: { minHeight: 44, minWidth: 72, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
    matchPointsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, backgroundColor: CARD },
    matchPoints: { color: ACCENT, fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
    heroStats: { flexDirection: 'row', gap: 6 },
    heroStat: { flex: 1, minWidth: 0, backgroundColor: CARD, padding: 8, borderWidth: 1, borderColor: LINE, gap: 2 },
    statValue: { color: TEXT, fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
    rankingButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, borderWidth: 1, borderColor: LINE, backgroundColor: SELECTED },
    notice: { padding: 12, borderWidth: 1, borderColor: LINE, backgroundColor: CARD, gap: 8 },
    error: { color: DANGER, fontSize: 13, lineHeight: 20 },
    nicknameInput: { minHeight: 44, borderWidth: 1, borderColor: CONTROL_LINE, borderRadius: 4, paddingHorizontal: 10, color: TEXT, backgroundColor: CARD },
    weeks: { gap: 6 },
    weekChip: { minHeight: 44, justifyContent: 'center', borderWidth: 1, borderColor: LINE, paddingHorizontal: 10, backgroundColor: CARD },
    primary: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: LINE, backgroundColor: SELECTED, padding: 8 },
    actionText: { color: ACCENT, fontSize: 13, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
    disabled: { opacity: .48 },
    matchHeading: { flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderColor: LINE, paddingBottom: 9 },
    league: { color: TEXT, fontSize: 13, lineHeight: 18, fontWeight: '600' },
    stateText: { flexShrink: 1, maxWidth: '35%', color: ACCENT, fontSize: 12, fontWeight: '600' },
    teams: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
    team: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6 },
    teamName: { color: TEXT, fontSize: 13, lineHeight: 18, fontWeight: '600', textAlign: 'center' },
    matchScore: { color: TEXT, fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
    prediction: { borderTopWidth: 1, borderColor: LINE, paddingTop: 10, gap: 8 },
    predictionLabel: { color: TEXT, fontSize: 13, fontWeight: '600' },
    scoreEditor: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    scoreSide: { flex: 1, minWidth: 0, alignItems: 'center' },
    scoreInput: { width: '100%', maxWidth: 108, minHeight: 46, padding: 4, borderWidth: 1, borderColor: CONTROL_LINE, borderRadius: 4, color: TEXT, fontSize: 19, fontWeight: '600', textAlign: 'center', backgroundColor: CARD },
    editorDash: { minWidth: 18, textAlign: 'center', color: MUTED },
    emptyCard: { padding: 12, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    emptyText: { color: MUTED, fontSize: 13, lineHeight: 20, paddingVertical: 8 },
    savedFooter: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderWidth: 1, borderColor: LINE, padding: 10, backgroundColor: PANEL },
    footerTitle: { color: TEXT, fontSize: 13, fontWeight: '600' },
    scoutWiseBadge: { alignSelf: 'flex-start', backgroundColor: RAIL, borderWidth: 1, borderColor: LINE, paddingHorizontal: 5, paddingVertical: 2 },
    scoutWiseBadgeText: { color: ACCENT, fontSize: 10, fontWeight: '600' },
    rankRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: LINE, padding: 9, backgroundColor: CARD },
    rankCopy: { flex: 1, minWidth: 0, gap: 3 },
    rankScore: { alignItems: 'flex-end', maxWidth: '36%', flexShrink: 1, gap: 2 },
    ownRank: { backgroundColor: SELECTED },
    rank: { minWidth: 24, textAlign: 'center', color: MUTED, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
    rankName: { color: TEXT, fontSize: 13, fontWeight: '600' },
    rankPoints: { color: TEXT, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
    scoreSummary: { flexDirection: 'row', gap: 6 },
    summaryCell: { flex: 1, minWidth: 0, gap: 3 },
    summaryValue: { color: ACCENT, fontSize: 15, fontWeight: '700' },
  }),
}));
