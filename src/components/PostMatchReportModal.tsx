import { reportLanguage } from '@/utils/reportFormat';
import { useReportReward } from '@/ads/useReportReward';
import { getMe, type Plan } from '@/services/api';
import {
  ensureSavedPostMatchSection, openSavedPostMatchReport, pollSavedPostMatchReport,
  type MatchFixture, type PostMatchCardData, type SavedPostMatchReport,
} from '@/services/matchPool';
import { reportScopeMatches } from '@/services/reportAccess';
import { useEffect, useMemo, useState } from 'react';

import FixtureReportCard, { FixtureReportIdentity, matchReportScore } from './FixtureReportCard';
import MatchReportLineups from './MatchReportLineups';
import MatchReportMomentum from './MatchReportMomentum';
import MatchReportPlayerAnalysis from './MatchReportPlayerAnalysis';
import MatchReportPlayerPerspectives from './MatchReportPlayerPerspectives';
import MatchReportTeamAnalysis from './MatchReportTeamAnalysis';
import MatchReportTeamComparison from './MatchReportTeamComparison';
import MatchReportTimeline from './MatchReportTimeline';
import MatchReportWorkspace, { MatchReportStatus } from './MatchReportWorkspace';
import PreMatchForecast from './PreMatchForecast';
import { PostMatchTacticalProfile } from './TeamReportTacticalProfile';
import { useReportForecastAvailability } from './useReportForecastAvailability';

const reportSections = [
  { id: 0, key: 'match-card', fill: true, tr: 'Maç Kartı', en: 'Match Card' },
  { id: 8, key: 'forecast', tr: 'Maç Öngörüsü', en: 'Match Forecast' },
  { id: 1, key: 'lineups', tr: 'Kadro ve Diziliş', en: 'Lineup & Formation' },
  { id: 2, key: 'timeline', tr: 'Maç Akışı', en: 'Match Timeline' },
  { id: 3, key: 'momentum', tr: 'Momentum', en: 'Momentum' },
  { id: 9, key: 'attack', tr: 'Hücum Profili', en: 'Attack Profile' },
  { id: 10, key: 'defense', tr: 'Savunma Profili', en: 'Defense Profile' },
  { id: 5, key: 'analysis', tr: 'Takım Analizi', en: 'Team Analysis' },
  { id: 7, key: 'standouts', tr: 'Öne Çıkan Oyuncular', en: 'Standout Players' },
  { id: 4, key: 'comparison', tr: 'Takım Karşılaştırması', en: 'Team Comparison' },
  { id: 6, key: 'players', tr: 'Oyuncu Analizi', en: 'Player Analysis' },
];

export default function PostMatchReportModal({ visible, onClose, onOpenPlans, fixture, tr: portalTr }: {
  visible: boolean;
  onClose: () => void;
  onOpenPlans: () => void;
  fixture: MatchFixture;
  tr: boolean;
}) {
  const [plan, setPlan] = useState<Plan>('Free');
  const [selectedId, setSelectedId] = useState(0);
  const [data, setData] = useState<PostMatchCardData | null>(null);
  const [savedReport, setSavedReport] = useState<SavedPostMatchReport | null>(null);
  const tr = reportLanguage(savedReport?.content?.language, portalTr ? "tr" : "en") === "tr";
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const hasMomentum = Boolean(data?.pressure?.some(point =>
    point.minute != null && Number.isFinite(Number(point.minute)) &&
    point.value != null && point.value !== '' && Number.isFinite(Number(point.value)) &&
    data.teams.some(team => team.id === point.team_id)
  ));
  const { unavailable: forecastUnavailable, forecast, onUnavailable } = useReportForecastAvailability(fixture.fixtureId, true, visible);
  const sections = useMemo(() => reportSections.filter(section =>
    (section.id !== 3 || hasMomentum) && (section.id !== 8 || !forecastUnavailable)), [hasMomentum, forecastUnavailable]);
  const page = Math.max(0, sections.findIndex(section => section.id === selectedId));
  const activeSection = sections[page].id;

  useEffect(()=>{if(!visible)return;let active=true;getMe().then(profile=>{if(!active)return;setPlan(profile.plan==='No Ads Monthly'||profile.plan==='Pro Monthly'||profile.plan==='Pro Yearly'?profile.plan:'Free');}).catch(()=>{if(active)setPlan('Free');});return()=>{active=false;};},[visible]);
  useEffect(() => {
    if (visible) setSelectedId(0);
  }, [visible, fixture.fixtureId]);
  useEffect(() => {
    if (selectedId !== activeSection) setSelectedId(activeSection);
  }, [selectedId, activeSection]);
  useEffect(() => {
    if (!visible) return;
    setData(null); setSavedReport(null); setError(false);
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = (result: SavedPostMatchReport) => {
      if (!active) return;
      setSavedReport(result); setData(result.content?.data || null);
      setError(!result.content?.data && result.status === 'failed');
      if (!result.content?.data && result.status !== 'failed') timer = setTimeout(poll, 2000);
    };
    const poll = () => {
      pollSavedPostMatchReport(fixture.fixtureId, portalTr).then(update).catch(() => {
        if (active) timer = setTimeout(poll, 5000);
      });
    };
    openSavedPostMatchReport(fixture.fixtureId, portalTr).then(update).catch(() => { if (active) { setError(true); } });
    return () => { active = false; if (timer) clearTimeout(timer); };
  }, [visible, fixture.fixtureId, retry, portalTr]);
  const activeAiSection = activeSection === 7 ? 'player_perspectives' : null;
  const reward = useReportReward(JSON.stringify(['post-match', fixture.fixtureId, tr]),
    activeSection === 9 ? 'attack' : activeSection === 10 ? 'defense' : activeAiSection === 'player_perspectives' ? 'secondStandout' : undefined,
    visible && plan === 'Free');
  const freePerspectives = plan === 'Free' && !reward.isUnlocked('secondStandout');
  const activeReward = plan === 'Free' && (activeAiSection === 'player_perspectives' && !freePerspectives);
  const hasReportData = !!data;
  const needsPaidScope = plan !== 'Free' || activeReward;
  useEffect(()=>{
    if(!visible||!hasReportData||!activeAiSection)return;
    const current=savedReport?.content?.sections?.[activeAiSection]?.status;
    if(current==='ready'&&reportScopeMatches(savedReport?.content?.sections?.[activeAiSection],needsPaidScope))return;
    let active=true;let timer:ReturnType<typeof setTimeout>|undefined;
    const accept = (next: SavedPostMatchReport) => {
      if (!active) return;
      const content = next.content;
      const state = content?.sections?.[activeAiSection];
      const ready = state?.status === 'ready' && reportScopeMatches(state, needsPaidScope);
      const deferred = !!content?.refresh_retry_after && Date.parse(content.refresh_retry_after) > Date.now();
      if (!ready && deferred && content) {
        setSavedReport({...next, content: {...content, sections: {
          ...content.sections, [activeAiSection]: {...state, status: 'failed'},
        }}});
        return;
      }
      setSavedReport(next);
      setData(previous => content?.data ?? previous);
      if (!ready && state?.status !== 'failed') timer = setTimeout(poll, 2000);
    };
    const poll = () => pollSavedPostMatchReport(fixture.fixtureId, tr).then(accept)
      .catch(() => { if (active) timer = setTimeout(poll, 5000); });
    ensureSavedPostMatchSection(fixture.fixtureId, tr, activeAiSection, activeReward).then(accept)
      .catch(() => { if (active) timer = setTimeout(poll, 5000); });
    return () => { active = false; if (timer) clearTimeout(timer); };
  },[visible,hasReportData,activeAiSection,fixture.fixtureId,tr,retry,needsPaidScope,activeReward]);
  const retrySections = () => setRetry(value => value + 1);
  const openPlans = () => { onClose(); onOpenPlans(); };
  const renderSection = (id: number) => {
    if (!data) {
      return <MatchReportStatus message={error
        ? (tr ? 'Maç bilgileri yüklenemedi.' : 'Unable to load match details.')
        : (tr ? 'Maç bilgileri yükleniyor…' : 'Loading match details…')}
        retryLabel={tr ? 'Tekrar Dene' : 'Try Again'} onRetry={error ? retrySections : undefined} />;
    }
    const active = visible && activeSection === id;
    switch (id) {
      case 0: return <FixtureReportCard postMatch data={data} tr={tr} fixture={fixture} />;
      case 8: return <PreMatchForecast workspace providedForecast={forecast} onUnavailable={onUnavailable} fixtureId={fixture.fixtureId}
        tr={tr} active={active} free={plan === 'Free'} onOpenPlans={openPlans} review={data} />;
      case 1: return <MatchReportLineups data={data} tr={tr} />;
      case 2: return <MatchReportTimeline data={data} tr={tr} />;
      case 3: return <MatchReportMomentum data={data} tr={tr} />;
      case 9:
      case 10: {
        const kind = id === 9 ? 'attack' : 'defense';
        return <PostMatchTacticalProfile data={data} tr={tr} kind={kind} active={active}
          free={plan === 'Free'} rewarded={reward.isUnlocked(kind)} onOpenPlans={openPlans} />;
      }
      case 5: return <MatchReportTeamAnalysis data={data} tr={tr} analysis={savedReport?.content?.team_analysis} />;
      case 7: {
        const content = savedReport?.content;
        const state = content?.sections?.player_perspectives;
        const analysis = reportScopeMatches(state, !freePerspectives) ? content?.player_perspectives : undefined;
        return <MatchReportPlayerPerspectives data={data} tr={tr} analysis={analysis}
          loading={!analysis && state?.status !== 'failed'} error={state?.status === 'failed'}
          onRetry={retrySections} free={freePerspectives} onOpenPlans={openPlans} />;
      }
      case 4: return <MatchReportTeamComparison workspace data={data} tr={tr} />;
      case 6: return <MatchReportPlayerAnalysis data={data} tr={tr} />;
      default: return null;
    }
  };

  return <MatchReportWorkspace key={fixture.fixtureId} visible={visible} name="post-match-report" tr={tr} sections={sections}
    page={page} onSelect={setSelectedId} onClose={onClose}
    identity={<FixtureReportIdentity postMatch fixture={fixture} tr={tr} score={matchReportScore(fixture, data)} />}
    renderSection={renderSection} reward={reward} onOpenPlans={openPlans} />;
}
