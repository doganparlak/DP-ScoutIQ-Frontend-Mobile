import LeagueRankingDialog from '@/components/LeagueRankingDialog';
import LeagueRulesModal from '@/components/LeagueRulesModal';
import { getDiscoveryAllTime, type DiscoveryLeagueState } from '@/services/discoveryLeague';
import { setDailyScoutNickname } from '@/services/api';
import type { AllTimePredictionRank } from '@/services/scorePrediction';
import { createThemedStyles, useThemedStyles } from '@/theme';
import { predictionDateTime, predictionPodiumSummary } from '@/utils/predictionPresentation';
import { ChevronRight, X } from 'lucide-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

const formatWeek = (value: string, tr: boolean) => new Date(value + 'T12:00:00Z').toLocaleDateString(tr ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'short' });
const weekRange = (data: DiscoveryLeagueState, tr: boolean) => `${formatWeek(data.weekStart, tr)} – ${formatWeek(data.weekEnd, tr)}`;
const planLabel = (tier: string, tr: boolean) => tier === 'pro' ? 'Pro' : tier === 'plus' ? 'Plus' : tr ? 'Ücretsiz' : 'Free';

export function DiscoveryLeagueHero({ data, error, onRetry, onRankings, onDayExpired, onUpdated }: {
  data: DiscoveryLeagueState | null; error: boolean; onRetry: () => void; onRankings: () => void; onDayExpired: () => void; onUpdated?: () => void;
}) {
  const { s, JADE, MUTED } = useThemedStyles(theme);
  const { i18n, t } = useTranslation();
  const tr = i18n.language.startsWith('tr');
  const [now, setNow] = React.useState(Date.now());
  const [rules, setRules] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const [nickname, setNickname] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState(false);
  const offset = React.useMemo(() => data ? Date.parse(data.serverNow) - Date.now() : 0, [data?.serverNow]);
  const expired = React.useRef('');
  React.useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const remaining = data ? Math.max(0, Math.ceil((Date.parse(data.deadline) - now - offset) / 1000)) : 0;
  React.useEffect(() => {
    if (data && remaining === 0 && expired.current !== data.deadline) {
      expired.current = data.deadline;
      onDayExpired();
    }
  }, [data?.deadline, remaining, onDayExpired]);

  const hours = Math.floor(remaining / 3600);
  const minutes = Math.floor(remaining % 3600 / 60);
  const seconds = remaining % 60;
  const rulesText = [t('helpGuideDaily1'), t('helpGuideDaily2'), t('helpGuideDaily3'), t('helpGuideDaily4')];
  function closeNickname() {
    if (saving) return;
    Keyboard.dismiss();
    setEditing(false);
  }
  async function saveNickname() {
    if (saving || nickname.trim().length < 2) return;
    setSaving(true);
    setSaveError(false);
    try {
      await setDailyScoutNickname(nickname.trim());
      Keyboard.dismiss();
      setEditing(false);
      onUpdated?.();
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={s.panel} testID="discovery-workspace">
      <View style={s.heading}>
        <View style={s.copy}>
          <Text accessibilityRole="header" style={s.title}>{tr ? 'Haftanın Yarışması' : 'Weekly Competition'}</Text>
          {!!data && <Text style={s.caption}>{weekRange(data, tr)}</Text>}
        </View>
        <Pressable testID="discovery-rules-open" accessibilityRole="button" onPress={() => setRules(true)} style={s.textButton}>
          <Text style={s.secondaryText}>{tr ? 'Kurallar' : 'Rules'}</Text>
        </Pressable>
      </View>
      {!!data && <>
        <View style={s.heading}>
          <View style={s.copy}>
            {!!data.nickname && <Text style={s.identity}>{data.nickname}</Text>}
            <Text style={s.caption}>{planLabel(data.tier, tr)}</Text>
          </View>
          <Pressable accessibilityRole="button" testID="discovery-edit-nickname" style={s.textButton}
            onPress={() => { setNickname(data.nickname ?? ''); setSaveError(false); setEditing(true); }}>
            <Text style={s.secondaryText}>{data.nickname ? (tr ? 'Takma Adı Düzenle' : 'Edit Nickname') : (tr ? 'Takma Ad Belirle' : 'Choose a Nickname')}</Text>
          </Pressable>
        </View>
        <View style={s.clock}>
          <View style={s.heading}>
            <Text style={s.caption}>{tr ? 'Günün sorusu için kalan süre' : 'Time left for today’s question'}</Text>
            <Text style={s.clockValue} accessibilityLabel={tr ? `${hours} saat ${minutes} dakika ${seconds} saniye` : `${hours} hours ${minutes} minutes ${seconds} seconds`}>
              {[hours, minutes, seconds].map(value => String(value).padStart(2, '0')).join(':')}
            </Text>
          </View>
          <Text style={s.caption}>{tr ? 'Son tarih' : 'Deadline'} · {predictionDateTime(data.deadline, tr)}</Text>
        </View>
        <View style={s.stats}>
          <View style={s.stat}>
            <Text style={s.statValue}>{data.available ? `${data.answered}/${data.available}` : data.answered}</Text>
            <Text style={s.caption}>{tr ? 'Cevap' : 'Answers'}</Text>
          </View>
          <View style={s.stat}><Text style={s.statValue}>{data.totalPoints}</Text><Text style={s.caption}>{tr ? 'Puan' : 'Points'}</Text></View>
          {!!data.rank && <View style={s.stat}><Text style={s.statValue}>{data.rank}</Text><Text style={s.caption}>{tr ? 'Sıra' : 'Rank'}</Text></View>}
        </View>
      </>}
      {!data && !error && <ActivityIndicator style={s.loading} color={JADE} />}
      <Pressable testID="discovery-rankings-open" accessibilityRole="button" style={[s.primary, s.rankingButton]} onPress={onRankings}>
        <Text style={[s.actionText, s.rankingLabel]}>{tr ? 'Sıralamaları Gör' : 'View Rankings'}</Text><ChevronRight size={17} color={JADE} />
      </Pressable>
      {error && <Pressable accessibilityRole="button" onPress={onRetry} style={s.textButton}>
        <Text style={s.error}>{tr ? 'Bilgiler yüklenemedi. Yeniden dene.' : 'Could not load league details. Retry.'}</Text>
      </Pressable>}
      <LeagueRulesModal visible={rules} onClose={() => setRules(false)} lines={rulesText} />
      <Modal visible={editing} transparent animationType={Platform.OS === 'ios' ? 'none' : 'fade'} onRequestClose={closeNickname}>
        <KeyboardAvoidingView style={s.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={s.modal} accessibilityViewIsModal testID="discovery-nickname">
            <View style={s.modalHeader}>
              <Text accessibilityRole="header" style={s.title}>{tr ? 'Takma Adın' : 'Your Nickname'}</Text>
              <Pressable testID="discovery-nickname-close" accessibilityRole="button" accessibilityLabel={tr ? 'Kapat' : 'Close'} disabled={saving}
                style={s.close} onPress={closeNickname}><X size={20} color={MUTED} /></Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.form}>
              <Text style={s.caption}>{tr ? 'İki ligde de aynı takma ad kullanılır.' : 'The same nickname is used in both leagues.'}</Text>
              <TextInput accessibilityLabel={tr ? 'Takma ad' : 'Nickname'} value={nickname} onChangeText={setNickname}
                maxLength={24} placeholder={tr ? 'Takma ad' : 'Nickname'} placeholderTextColor={MUTED} style={s.input} autoCapitalize="none" />
              {saveError && <Text style={s.error}>{tr ? 'Kaydedilemedi. Takma ad kullanılıyor olabilir.' : 'Could not save. This nickname may be taken.'}</Text>}
              <Pressable accessibilityRole="button" disabled={saving || nickname.trim().length < 2}
                style={[s.primary, (saving || nickname.trim().length < 2) && s.disabled]} onPress={() => void saveNickname()}>
                {saving ? <ActivityIndicator color={JADE} /> : <Text style={s.actionText}>{tr ? 'Kaydet' : 'Save'}</Text>}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

export function DiscoveryLeagueRankings({ data, visible, onClose }: { data: DiscoveryLeagueState | null; visible: boolean; onClose: () => void }) {
  const { s, JADE } = useThemedStyles(theme);
  const { i18n } = useTranslation();
  const tr = i18n.language.startsWith('tr');
  const [tab, setTab] = React.useState<'weekly' | 'allTime'>('weekly');
  const [sort, setSort] = React.useState<'total' | 'average'>('total');
  const [rows, setRows] = React.useState<AllTimePredictionRank[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState(false);
  const [retry, setRetry] = React.useState(0);
  React.useEffect(() => { if (visible) { setTab('weekly'); setSort('total'); } }, [visible]);
  React.useEffect(() => {
    if (!visible || tab !== 'allTime') return;
    let active = true;
    setLoading(true);
    setError(false);
    getDiscoveryAllTime(sort).then(next => { if (active) setRows(next); })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [tab, sort, visible, retry]);
  const weekly = data?.leaderboard ?? [];
  return (
    <LeagueRankingDialog testID="discovery-rankings" visible={visible} tr={tr} week={data ? weekRange(data, tr) : undefined}
      period={tab} sort={sort} onPeriod={setTab} onSort={setSort} onClose={onClose}
      note={tab === 'weekly' ? (tr ? 'Doğru cevap 3 puan · Plus +1 · Pro +2' : 'Correct answer 3 pts · Plus +1 · Pro +2')
        : (tr ? 'Birincilik 3, ikincilik 2, üçüncülük 1 puan.' : 'First place 3, second 2, third 1 point.')}>
      {tab === 'weekly' ? (
        weekly.length ? weekly.map(row => (
          <View key={row.rank} style={[s.rankRow, row.isYou && s.ownRank]}>
            <Text style={s.rank}>{row.rank}</Text>
            <View style={s.copy}>
              <Text style={s.rankName}>{row.nickname || (tr ? 'Oyuncu' : 'Player')}{row.isYou ? (tr ? ' · Sen' : ' · You') : ''}</Text>
              <Text style={s.caption}>{planLabel(row.tier, tr)} · {row.played}/{data?.available ?? 7} {tr ? 'cevap' : 'answered'}</Text>
            </View>
            <View style={s.rankScore}>
              <Text style={[s.rankPoints, row.isYou && { color: JADE }]}>{row.score} <Text style={s.caption}>{tr ? 'puan' : 'pts'}</Text></Text>
              {row.bonusPoints > 0 && <Text style={s.caption}>{row.basePoints} + {row.bonusPoints}</Text>}
            </View>
          </View>
        )) : <Text style={s.empty}>{tr ? 'Henüz cevap gönderilmedi.' : 'No answers have been submitted yet.'}</Text>
      ) : loading ? <ActivityIndicator color={JADE} style={s.loading} />
        : error ? <Pressable accessibilityRole="button" style={s.primary} onPress={() => setRetry(n => n + 1)}>
          <Text style={s.error}>{tr ? 'Yüklenemedi. Yeniden dene.' : 'Could not load. Retry.'}</Text>
        </Pressable>
          : !rows.length ? <Text style={s.empty}>{tr ? 'Henüz tamamlanan hafta yok.' : 'No completed weeks yet.'}</Text>
          : rows.map(row => (
            <View key={row.rank} style={[s.rankRow, row.isYou && s.ownRank]}>
              <Text style={s.rank}>{row.rank}</Text>
              <View style={s.copy}>
                <Text style={s.rankName}>{row.nickname || (tr ? 'Oyuncu' : 'Player')}{row.isYou ? (tr ? ' · Sen' : ' · You') : ''}</Text>
                <Text style={s.caption}>{row.weeksParticipated} {tr ? 'hafta' : 'weeks'}</Text>
                <Text style={s.caption}>{predictionPodiumSummary(row, tr)}</Text>
              </View>
              <View style={s.rankScore}>
                <Text style={s.rankPoints}>{sort === 'average' ? row.averagePoints.toLocaleString(tr ? 'tr-TR' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : row.totalPoints}</Text>
                <Text style={s.caption}>{sort === 'average' ? (tr ? 'puan/hafta' : 'pts/week') : (tr ? 'puan' : 'pts')}</Text>
              </View>
            </View>
          ))}
    </LeagueRankingDialog>
  );
}

const theme = createThemedStyles(({ CARD, CONTROL_LINE, DANGER, JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT }) => ({
  JADE, MUTED,
  s: StyleSheet.create({
    panel: { padding: 12, gap: 10, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    copy: { flex: 1, minWidth: 0, gap: 3 },
    title: { color: TEXT, fontSize: 16, fontWeight: '600', flexShrink: 1 },
    caption: { color: MUTED, fontSize: 12, lineHeight: 18, flexShrink: 1 },
    identity: { color: TEXT, fontSize: 13, fontWeight: '600' },
    textButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
    secondaryText: { color: MUTED, fontSize: 13, fontWeight: '600' },
    clock: { padding: 10, gap: 4, backgroundColor: CARD, borderWidth: 1, borderColor: LINE },
    clockValue: { color: JADE, fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
    stats: { flexDirection: 'row', gap: 6 },
    stat: { flex: 1, minWidth: 0, padding: 8, gap: 2, backgroundColor: CARD, borderWidth: 1, borderColor: LINE },
    statValue: { color: TEXT, fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
    primary: { minHeight: 44, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: LINE, padding: 8, backgroundColor: SELECTED },
    rankingButton: { flexDirection: 'row', gap: 8 },
    actionText: { color: JADE, fontSize: 13, fontWeight: '600' },
    rankingLabel: { flex: 1 },
    error: { color: DANGER, fontSize: 13, lineHeight: 19 },
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,.64)', padding: 14, justifyContent: 'center' },
    modal: { width: '100%', maxWidth: 520, maxHeight: '88%', alignSelf: 'center', borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingLeft: 12, borderBottomWidth: 1, borderColor: LINE, backgroundColor: RAIL },
    close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    form: { padding: 12, gap: 10 },
    input: { minHeight: 44, paddingHorizontal: 10, borderWidth: 1, borderColor: CONTROL_LINE, borderRadius: 4, backgroundColor: CARD, color: TEXT },
    disabled: { opacity: .48 },
    rankRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: LINE, padding: 9, backgroundColor: CARD },
    ownRank: { backgroundColor: SELECTED },
    rank: { minWidth: 24, textAlign: 'center', color: MUTED, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
    rankName: { color: TEXT, fontSize: 13, fontWeight: '600' },
    rankPoints: { color: TEXT, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
    rankScore: { alignItems: 'flex-end', maxWidth: '36%', flexShrink: 1, gap: 2 },
    empty: { color: MUTED, paddingVertical: 8, fontSize: 13, lineHeight: 20 },
    loading: { padding: 16 },
  }),
}));
