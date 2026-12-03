import { matchPoolRequest } from '@/services/api';
import type { MatchFixture } from '@/services/matchPool';
import { readRecentSearches, type RecentSearch } from '@/services/recentSearches';
import { createThemedStyles, useThemedStyles } from '@/theme';
import type { MainTabsParamList } from '@/types';
import { useFocusEffect, useNavigation, type NavigationProp } from '@react-navigation/native';
import { ArrowUpRight, ChevronRight } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import PanelFixturePreview from './PanelFixturePreview';

function RecentImage({ uri }: { uri: string }) {
  const { styles } = useThemedStyles(getStyles);
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <Image source={{ uri }} resizeMode="contain" accessible={false}
      style={styles.portrait} onError={() => setFailed(true)} />
  );
}

export default function ProfileSummary({ userId }: { userId?: number }) {
  const { styles, JADE, MUTED } = useThemedStyles(getStyles);
  const { t, i18n } = useTranslation();
  const tr = i18n.language.startsWith('tr');
  const navigation = useNavigation<NavigationProp<MainTabsParamList>>();
  const [recent, setRecent] = useState<RecentSearch[]>([]);
  const [dailyAvailable, setDailyAvailable] = useState(false);

  useFocusEffect(useCallback(() => {
    if (userId === undefined) return;
    let active = true;
    void readRecentSearches(userId).then(items => {
      if (active) setRecent(items.slice(0, 3));
    }).catch(() => { if (active) setRecent([]); });
    void matchPoolRequest<{ dailyPlayerQuestionAvailable?: boolean }>('/me/dashboard-summary')
      .then(summary => { if (active) setDailyAvailable(summary.dailyPlayerQuestionAvailable === true); })
      .catch(() => { if (active) setDailyAvailable(false); });
    return () => { active = false; };
  }, [userId]));

  const recentTypes = {
    player: { route: 'Strategy', label: t('portfolioPlayers', 'Players') },
    team: { route: 'TeamPool', label: t('portfolioTeams', 'Teams') },
    fixtures: { route: 'MatchPool', label: t('matchTeamGuideTitle', 'Team Fixtures') },
    league: { route: 'LeaguePool', label: t('exploreLeagues', 'Leagues') },
    season: { route: 'SeasonData', label: t('careerHistory', 'Career History') },
  } as const;
  const dailyMatches = (fixture?: MatchFixture) => navigation.navigate('MatchPool', {
    view: 'daily', viewRequest: Date.now(), dailyFixture: fixture,
  });
  const shortcuts = [
    { key: 'players', label: t('portfolioPlayers', 'Players'), open: () => navigation.navigate('Strategy') },
    { key: 'teams', label: t('portfolioTeams', 'Teams'), open: () => navigation.navigate('TeamPool') },
    { key: 'leagues', label: t('exploreLeagues', 'Leagues'), open: () => navigation.navigate('LeaguePool') },
    { key: 'matches', label: t('portfolioMatches', 'Matches'), open: () => dailyMatches() },
  ];
  const openRecent = ({ kind, title, playerId }: RecentSearch) => {
    if (kind === 'fixtures') navigation.navigate('MatchPool', { view: 'team', viewRequest: Date.now() });
    else if (kind === 'season' && playerId !== undefined && title) {
      navigation.navigate('SeasonData', { player: { id: playerId, name: title }, visitKey: Date.now(), resume: true });
    } else navigation.navigate(recentTypes[kind].route);
  };

  return (
    <View style={styles.page} testID="panel-workspace">
      <PanelFixturePreview tr={tr} onOpen={dailyMatches} onOpenAll={() => dailyMatches()} />

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>{tr ? 'Hızlı Erişim' : 'Quick Access'}</Text>
        <View style={styles.shortcuts}>
          {shortcuts.map(({ key, label, open }) => (
            <Pressable key={key} testID={`panel-shortcut-${key}`} accessibilityRole="button"
              onPress={open} style={({ pressed }) => [styles.shortcut, pressed && styles.pressed]}>
              <Text style={styles.shortcutLabel}>{label}</Text>
              <ArrowUpRight size={15} color={JADE} />
            </Pressable>
          ))}
        </View>
      </View>

      {recent.length > 0 && (
        <View style={styles.section} testID="panel-recent-section">
          <Text accessibilityRole="header" style={styles.heading}>{tr ? 'Son Aramalar' : 'Recent Searches'}</Text>
          <View style={styles.list}>
            {recent.map(item => {
              const { kind, title, imageUrl, searchedAt } = item;
              const { label } = recentTypes[kind];
              const date = searchedAt > 0
                ? new Date(searchedAt).toLocaleDateString(tr ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short' })
                : '';
              const metadata = [title && label, date].filter(Boolean).join(' · ');
              return (
                <Pressable key={kind} testID={`panel-recent-${kind}`} accessibilityRole="button"
                  onPress={() => openRecent(item)} style={({ pressed }) => [styles.recentRow, pressed && styles.pressed]}>
                  {!!imageUrl && <RecentImage key={imageUrl} uri={imageUrl} />}
                  <View style={styles.rowText}>
                    <Text style={styles.label} numberOfLines={2}>{title || label}</Text>
                    {!!metadata && <Text style={styles.description}>{metadata}</Text>}
                  </View>
                  <ChevronRight size={16} color={MUTED} />
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>{tr ? 'Öne Çıkan' : 'Featured'}</Text>
        <Pressable testID="panel-featured" accessibilityRole="button"
          onPress={() => dailyAvailable ? navigation.navigate('DailyScout', { visitKey: Date.now() }) : navigation.navigate('ScorePrediction')}
          style={({ pressed }) => [styles.featured, pressed && styles.pressed]}>
          <View style={styles.rowText}>
            <Text style={styles.label}>{dailyAvailable
              ? (tr ? 'Günün Oyuncu Sorusu' : 'Today’s Player Question')
              : t('scorePredictionTitle', 'Score Prediction League')}</Text>
            <Text style={styles.description}>{dailyAvailable
              ? (tr ? 'İpuçlarından oyuncuyu bul.' : 'Identify the player from the clues.')
              : (tr ? 'Bu haftanın maçlarını ve tahminlerini aç.' : 'Open this week’s fixtures and predictions.')}</Text>
          </View>
          <ChevronRight size={18} color={JADE} />
        </Pressable>
      </View>
    </View>
  );
}

const getStyles = createThemedStyles(({ CARD, JADE, LINE, MUTED, PANEL, SELECTED, TEXT }) => ({
  JADE, MUTED,
  styles: StyleSheet.create({
    page: { gap: 20 },
    section: { gap: 8 },
    heading: { color: TEXT, fontSize: 16, fontWeight: '600' },
    list: { borderTopWidth: 1, borderLeftWidth: 1, borderRightWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    recentRow: { minHeight: 60, paddingHorizontal: 12, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderColor: LINE },
    rowText: { flex: 1, minWidth: 0, gap: 3 },
    portrait: { width: 34, height: 34, borderWidth: 1, borderColor: LINE, backgroundColor: CARD },
    label: { color: TEXT, fontSize: 14, fontWeight: '600' },
    description: { color: MUTED, fontSize: 12, lineHeight: 17 },
    shortcuts: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderLeftWidth: 1, borderColor: LINE },
    shortcut: { width: '50%', minHeight: 50, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 6, borderBottomWidth: 1, borderRightWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    shortcutLabel: { flex: 1, color: TEXT, fontSize: 13, fontWeight: '600' },
    featured: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderLeftWidth: 2, borderColor: LINE, borderLeftColor: JADE, backgroundColor: PANEL },
    pressed: { backgroundColor: SELECTED },
  }),
}));
