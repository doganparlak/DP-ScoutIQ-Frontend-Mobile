import InlineBannerSlot from '@/ads/InlineBannerSlot';
import BannerAdFreePrompt from '@/components/BannerAdFreePrompt';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';

import { ContractDateFilter,ContractStatusFilter,type ContractStatus } from '@/components/ContractFilters';
import FavoritePlayers from '@/components/FavoritePlayers';
import PortfolioFilters from '@/components/PortfolioFilters';
import PortfolioRoleFilter from '@/components/PortfolioRoleFilter';
import PortfolioSelectionField from '@/components/PortfolioSelectionField';
import { portfolioFacetValue, type PortfolioFacetPlayer, type PortfolioSelectorKey } from '@/utils/portfolioFilters';
import SharedMatchupCenter from '@/components/SharedMatchupCenter';
import { getMe,type Plan } from '@/services/api';
import { useFocusEffect,useIsFocused,useRoute } from '@react-navigation/native';
import { BarChart3,BookMarked,CalendarSearch,Database,Shield,Trophy } from 'lucide-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable,ScrollView,StyleSheet,Text,TextInput,View } from 'react-native';

import { TutorialPageGuide, useTutorial } from '@/components/Tutorial';

const MemoizedFavoritePlayers = React.memo(FavoritePlayers);
const EMPTY_SELECTIONS: Record<PortfolioSelectorKey, string[]> = { country: [], team: [], league: [] };

export function PortfolioWorkspaceScreen() {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, MUTED} = themed;

  const { t, i18n } = useTranslation();
  const tr = i18n.language.startsWith('tr');
  const isFocused = useIsFocused();
  const tutorial = useTutorial();
  const [plan, setPlan] = React.useState<Plan>("Free");
  const [isFree, setIsFree] = React.useState(false);
  const [bannerPrompt, setBannerPrompt] = React.useState(false);
  useFocusEffect(React.useCallback(() => {
    let active = true;
    getMe().then(me => {
      if (!active) return;
      const current = me.plan;
      setPlan(current === 'No Ads Monthly' || current === 'Pro Monthly' || current === 'Pro Yearly' ? current : 'Free');
      setIsFree(current === 'Free');
    }).catch(() => { if (active) setPlan('Free'); });
    return () => {
      active = false;
      setIsFree(false);
      setBannerPrompt(false);
    };
  }, []));
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [status, setStatus] = React.useState<ContractStatus>('');
  const [roles, setRoles] = React.useState<string[]>([]);
  const [savedPlayers, setSavedPlayers] = React.useState<PortfolioFacetPlayer[]>([]);
  const [selections, setSelections] = React.useState(EMPTY_SELECTIONS);
  const pageScroll = React.useRef<ScrollView>(null);
  const portfolioFilters = React.useMemo(() => ({ values, status, roles, selections }), [values, status, roles, selections]);
  const deferredPortfolioFilters = React.useDeferredValue(portfolioFilters);
  const update = (key: string, value: string) => setValues(previous => ({ ...previous, [key]: value }));
  const showBanner = isFocused && isFree && !tutorial.active;
  const advancedCount = [
    selections.country.length, values.agemin || values.agemax, status, values.loanEnd, values.contractEnd,
  ].filter(Boolean).length;

  const selector = (key: PortfolioSelectorKey, label: string, placeholder: string) => {
    const relatedKey = key === 'team' ? 'league' : key === 'league' ? 'team' : null;
    const relevantPlayers = relatedKey && selections[relatedKey].length
      ? savedPlayers.filter(player => selections[relatedKey].includes(portfolioFacetValue(player, relatedKey)))
      : savedPlayers;
    const options = [...new Set([
      ...selections[key], ...relevantPlayers.map(player => portfolioFacetValue(player, key)).filter(Boolean),
    ])].sort((a, b) => a.localeCompare(b, i18n.language));
    return <PortfolioSelectionField
      testID={`portfolio-filter-${key}`}
      label={label}
      placeholder={placeholder}
      options={options}
      value={selections[key]}
      onChange={value => setSelections(previous => ({ ...previous, [key]: value }))}
    />;
  };

  const textFilter = (key: string, label: string, placeholder: string) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        testID={`portfolio-filter-${key}`}
        accessibilityLabel={label}
        value={values[key] ?? ''}
        onChangeText={value => update(key, value)}
        placeholder={placeholder}
        placeholderTextColor={MUTED}
        style={styles.input}
      />
    </View>
  );

  return <ScrollView ref={pageScroll} style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <PortfolioFilters
      active={Boolean(advancedCount || roles.length || values.name?.trim() || selections.team.length || selections.league.length)}
      onClear={() => { setValues({}); setStatus(''); setRoles([]); setSelections(EMPTY_SELECTIONS); }}
      advancedCount={advancedCount}
      advanced={
        <>
          <View style={styles.range}>
            {selector('country', tr ? 'Uyruk' : 'Nationality', tr ? 'Uyruk seç' : 'Select nationality')}
            <View style={styles.field}>
              <Text style={styles.label}>{t('age', 'Age')}</Text>
              <View style={styles.range}>
                {(['min', 'max'] as const).map(bound => {
                  const label = bound === 'min' ? 'Min' : 'Max';
                  return <TextInput
                    key={bound}
                    accessibilityLabel={`${t('age', 'Age')} ${label}`}
                    keyboardType="number-pad"
                    value={values[`age${bound}`] ?? ''}
                    onChangeText={value => update(`age${bound}`, value.replace(/\D/g, '').slice(0, 3))}
                    placeholder={label}
                    placeholderTextColor={MUTED}
                    style={[styles.input, styles.ageInput]}
                  />;
                })}
              </View>
            </View>
          </View>
          <ContractStatusFilter value={status} onChange={value => {
            setStatus(value);
            if (value === 'permanent') update('loanEnd', '');
          }} />
          <View style={styles.range}>
            <View style={styles.field}>
              <ContractDateFilter testID="portfolio-loan-end" label={t('contractLoanEnd', 'Loan end date')}
                value={values.loanEnd ?? ''} disabled={status === 'permanent'} onChange={value => {
                  update('loanEnd', value);
                  if (value && status !== 'loan') setStatus('loan');
                }} />
            </View>
            <View style={styles.field}>
              <ContractDateFilter testID="portfolio-contract-end" label={t('contractPermanentEnd', 'Contract end date')}
                value={values.contractEnd ?? ''} onChange={value => update('contractEnd', value)} />
            </View>
          </View>
        </>
      }
    >
      <View style={styles.range}>
        {textFilter('name', tr ? 'Oyuncu adı' : 'Player name', tr ? 'Oyuncu ara' : 'Search players')}
        {selector('team', tr ? 'Takım' : 'Team', tr ? 'Takım seç' : 'Select team')}
      </View>
      <View style={styles.range}>
        {selector('league', tr ? 'Lig' : 'League', tr ? 'Lig seç' : 'Select league')}
        <View style={styles.field}><PortfolioRoleFilter value={roles} onChange={setRoles} /></View>
      </View>
    </PortfolioFilters>
    {[0, 1, 2].map(frame => <TutorialPageGuide key={frame} page="playerPortfolio" frame={frame} onShow={y => pageScroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true })} />)}
    {showBanner && <InlineBannerSlot canLoad tr={tr} onClose={() => setBannerPrompt(true)} />}
    <BannerAdFreePrompt visible={showBanner && bannerPrompt} tr={tr} onClose={() => setBannerPrompt(false)} />
    <MemoizedFavoritePlayers plan={plan} workspaceFilters={deferredPortfolioFilters} onSavedPlayersChange={setSavedPlayers} />
  </ScrollView>;
}

export function MatchupWorkspaceScreen() {
  const themed = useThemedStyles(getModuleTheme);
  const {styles} = themed;

  const pageScroll = React.useRef<ScrollView>(null);
  return <ScrollView ref={pageScroll} style={styles.screen} contentContainerStyle={styles.content}><SharedMatchupCenter workspace tutorialOnShow={y => pageScroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true })} /></ScrollView>;
}

const emptyWorkspaces = {
  MatchPortfolio: { label: 'matchPortfolioWorkspace', Icon: BookMarked },
  TeamAnalysis: { label: 'teamAnalysisWorkspace', Icon: BarChart3 },
  TeamPool: { label: 'teamPoolWorkspace', Icon: Shield },
  LeaguePool: { label: 'leaguePoolWorkspace', Icon: Trophy },
  MatchPool: { label: 'matchPoolWorkspace', Icon: CalendarSearch },
  SeasonData: { label: 'seasonDataWorkspace', Icon: Database },
} as const;

export function EmptyWorkspaceScreen() {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, ACCENT} = themed;

  const route = useRoute();
  const { t, i18n } = useTranslation();
  const { label, Icon } = emptyWorkspaces[route.name as keyof typeof emptyWorkspaces];
  return <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
    <View style={styles.panel}>
      <View style={styles.heading}><Icon size={20} color={ACCENT} /><Text style={styles.title}>{t(label)}</Text></View>
      <View style={[styles.empty, { minHeight: 280 }]}>
        <Icon size={42} color={ACCENT} />
        <Text style={styles.emptyTitle}>{i18n.language.startsWith('tr') ? 'Henüz veri yok' : 'No data yet'}</Text>
      </View>
    </View>
  </ScrollView>;
}


const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {ACCENT, BG, PANEL, CARD, TEXT, MUTED, LINE, CONTROL_LINE} = colors;

  const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG }, content: { padding: 16, gap: 18, paddingBottom: 32 },
  panel: { padding: 16, gap: 15, backgroundColor: PANEL, borderWidth: 1, borderColor: LINE, borderRadius: 20 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 9 }, title: { flex: 1, color: ACCENT, fontWeight: '800', fontSize: 18 },
  field: { flex: 1, minWidth: 0, gap: 4 },
  label: { color: MUTED, fontSize: 12, fontWeight: '500' },
  input: { minHeight: 44, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 4, backgroundColor: CARD, borderWidth: 1, borderColor: CONTROL_LINE, color: TEXT },
  ageInput: { flex: 1, minWidth: 0 },
  range: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 28 }, emptyTitle: { color: TEXT, fontSize: 16, fontWeight: '700' }, emptyText: { color: MUTED, textAlign: 'center', fontSize: 13 },
});
  return {ACCENT, BG, PANEL, CARD, TEXT, MUTED, LINE, styles};
});
