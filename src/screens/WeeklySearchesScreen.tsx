import InlineBannerSlot from '@/ads/InlineBannerSlot';
import BannerAdFreePrompt from '@/components/BannerAdFreePrompt';
import { TutorialPageGuide, useTutorial } from '@/components/Tutorial';
import WeeklyPopularPlayerCard from '@/components/WeeklyPopularPlayerCard';
import { getMe, getWeeklyPopularPlayers } from '@/services/api';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { useFocusEffect,useIsFocused,useRoute,type RouteProp } from '@react-navigation/native';
import { ChevronDown } from 'lucide-react-native';
import MatchCrest from '@/components/MatchCrest';
import { Badge } from '@/components/LeaguePerformanceControls';
import { sportmonksTeamImage } from '@/utils/sportmonksImages';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator,FlatList,Pressable,StyleSheet,Text,View } from 'react-native';

import type { MainTabsParamList } from '@/types';

type WeeklyRow = Awaited<ReturnType<typeof getWeeklyPopularPlayers>>[number];

export default function WeeklySearchesScreen() {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, JADE, MUTED} = themed;

  const { t, i18n } = useTranslation();
  const tr = i18n.language.startsWith('tr');
  const focused = useIsFocused();
  const tutorial = useTutorial();
  const [freePlan, setFreePlan] = React.useState(false);
  const [bannerPrompt, setBannerPrompt] = React.useState(false);
  const route = useRoute<RouteProp<MainTabsParamList, 'Weekly'>>();
  const [expanded, setExpanded] = React.useState<string | null>(null);
  const [rows, setRows] = React.useState<WeeklyRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);
  const [retry, setRetry] = React.useState(0);
  const listRef = React.useRef<FlatList<WeeklyRow>>(null);

  useFocusEffect(React.useCallback(() => {
    let active = true;
    setLoading(true);
    setError(false);
    setRows([]);
    setExpanded(null);
    setFreePlan(false);
    getMe().then(me => { if (active) setFreePlan(me.plan === 'Free'); }).catch(() => {});
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    const load = async () => {
      try {
        const result = await getWeeklyPopularPlayers(10, false);
        if (active) setRows(result);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [route.params?.visitKey, retry]));

  const showBanner = focused && freePlan && !tutorial.active && rows.length > 1;
  return <View style={styles.screen} testID="weekly-workspace">
    <FlatList
      ref={listRef}
      data={rows}
      extraData={expanded}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.content}
      ListHeaderComponent={<View style={styles.headerGroup}>
        <TutorialPageGuide page="weekly" onShow={() => listRef.current?.scrollToOffset({ offset: 0, animated: true })} />
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={styles.title}>{tr ? 'Haftalık Arama Sıralaması' : 'Weekly Search Rankings'}</Text>
        </View>
      </View>}
      ListEmptyComponent={<View style={styles.empty} accessibilityLiveRegion="polite">
        {loading ? <ActivityIndicator color={JADE} /> : <>
          <Text style={styles.subtitle}>{error
            ? t('weeklyPopularRevealFailed', 'Could not load popular players')
            : t('weeklyPopularEmpty', 'No popular players have been recorded this week yet.')}</Text>
          {error && <Pressable accessibilityRole="button" onPress={() => setRetry(value => value + 1)} style={styles.retry}>
            <Text style={styles.retryText}>{t('retry', 'Try again')}</Text>
          </Pressable>}
        </>}
      </View>}
      renderItem={({ item, index }) => {
        const { name, meta } = item.player;
        const rank = index + 1;
        const open = expanded === item.id;
        return <>
          <View style={styles.player}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
              accessibilityLabel={`${rank}. ${name}`} onPress={() => setExpanded(open ? null : item.id)}
              style={({ pressed }) => [styles.row, (open || pressed) && styles.selected]} testID={`weekly-player-${rank}`}>
              <Text style={[styles.rank, rank === 1 && { color: JADE }]}>{rank}</Text>
              <Badge player url={meta?.imageUrl} size={36} />
              <View style={styles.playerIdentity}>
                <Text style={styles.name}>{name}</Text>
                {!!(meta?.team || meta?.league) && <View style={styles.club}>
                  <MatchCrest imageUrl={meta?.teamLogoUrl} fallback={sportmonksTeamImage(meta?.teamId)} size={14} />
                  <Text style={styles.subtitle} numberOfLines={1}>{[meta?.team, meta?.league].filter(Boolean).join(' · ')}</Text>
                </View>}
              </View>
              <ChevronDown size={16} color={MUTED} style={open && styles.chevronUp} />
            </Pressable>
            {open && <View style={styles.details}><WeeklyPopularPlayerCard id={item.id} player={item.player} /></View>}
          </View>
          {showBanner && rank % 2 === 1 && rank < rows.length && <InlineBannerSlot canLoad tr={tr} onClose={() => setBannerPrompt(true)} />}
        </>;
      }}
    />
    <BannerAdFreePrompt visible={showBanner && bannerPrompt} tr={tr} onClose={() => setBannerPrompt(false)} />
  </View>;
}

const getModuleTheme = createThemedStyles(({ BG, CARD, JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT }: ThemeColors) => ({
  JADE, MUTED,
  styles: StyleSheet.create({
    screen: { flex: 1, backgroundColor: BG },
    content: { padding: 14, gap: 6, paddingBottom: 32, width: '100%', maxWidth: 720, alignSelf: 'center' },
    headerGroup: { gap: 10, marginBottom: 4 },
    heading: { backgroundColor: RAIL, borderColor: LINE, borderWidth: 1, padding: 12 },
    title: { color: TEXT, fontWeight: '600', fontSize: 15 },
    player: { backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
    row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingHorizontal: 10, paddingVertical: 8, gap: 9 },
    selected: { backgroundColor: SELECTED },
    chevronUp: { transform: [{ rotate: '180deg' }] },
    rank: { minWidth: 22, textAlign: 'center', fontSize: 15, fontWeight: '600', color: MUTED, fontVariant: ['tabular-nums'] },
    playerIdentity: { flex: 1, minWidth: 0, gap: 4 },
    name: { color: TEXT, fontSize: 14, fontWeight: '700' },
    club: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    subtitle: { flexShrink: 1, fontSize: 12, lineHeight: 18, color: MUTED },
    details: { borderTopWidth: 1, borderColor: LINE, padding: 10 },
    empty: { alignItems: 'center', gap: 10, padding: 20, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    retry: { minHeight: 44, borderWidth: 1, borderColor: LINE, backgroundColor: CARD, paddingHorizontal: 12, justifyContent: 'center' },
    retryText: { color: JADE, fontWeight: '600' },
  }),
}));
