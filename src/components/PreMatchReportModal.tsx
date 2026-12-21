import { portraitUrl } from '@/utils/sportmonksImages';
import { reportLanguage } from '@/utils/reportFormat';
import { useReportReward } from '@/ads/useReportReward';
import { reportScopeMatches } from '@/services/reportAccess';
import { useEffect,useMemo,useRef,useState } from 'react';
import { PreMatchReportContext } from './PreMatchReportContext';

import { getMe,type Plan } from '@/services/api';
import { ensureSavedPreMatchSection,getPreMatchCard,openSavedPreMatchReport,pollSavedPreMatchReport,type MatchFixture,type PostMatchCardData,type SavedPreMatchReport } from '@/services/matchPool';
import MatchReportWorkspace, { MatchReportStatus } from './MatchReportWorkspace';
import FixtureReportCard, { FixtureReportIdentity } from './FixtureReportCard';
import PreMatchFormResults from './PreMatchFormResults';
import PreMatchForecast from './PreMatchForecast';
import {useReportForecastAvailability} from './useReportForecastAvailability';
import PreMatchLineups from './PreMatchLineups';
import PreMatchMomentum from './PreMatchMomentum';
import PreMatchPlayers from './PreMatchPlayers';
import PreMatchScoreFlow from './PreMatchScoreFlow';
import PreMatchTeamAnalysis from './PreMatchTeamAnalysis';
import PreMatchTeamComparison from './PreMatchTeamComparison';
const reportSections = [
  {key:'match-card',fill:true,id:0,tr:'Maç Kartı',en:'Match Card'},
  {key:'forecast',id:1,tr:'Maç Öngörüsü',en:'Match Forecast'},
  {key:'lineups',id:2,tr:'Kadro ve Diziliş',en:'Lineup & Formation'},
  {key:'form',id:3,tr:'Form ve Sonuçlar',en:'Form & Results'},
  {key:'players',id:4,tr:'Göze Çarpan Oyuncular',en:'Standout Players'},
  {key:'momentum',id:5,tr:'Momentum',en:'Momentum'},
  {key:'score-flow',fill:true,id:6,tr:'Skor Akış Profili',en:'Score Flow Profile'},
  {key:'analysis',id:8,tr:'Takım Analizi',en:'Team Analysis'},
  {key:'comparison',id:7,tr:'Takım Karşılaştırması',en:'Team Comparison'},
];
export default function PreMatchReportModal({fixture,tr:portalTr,onClose,onOpenPlans,initialSection='match_card'}:{fixture:MatchFixture;tr:boolean;onClose:()=>void;onOpenPlans:()=>void;initialSection?:'match_card'|'forecast'}) {
  const [selectedId, setSelectedId] = useState(initialSection === 'forecast' ? 1 : 0);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [plan, setPlan] = useState<Plan>('Free');
  const reportKey = JSON.stringify([fixture.fixtureId, portalTr]);
  const openKey = JSON.stringify([reportKey, retry]);
  const [report, setReport] = useState<{key: string; value: SavedPreMatchReport} | null>(null);
  const [openedKey, setOpenedKey] = useState<string | null>(null);
  const revision = useRef<string | undefined>(undefined);
  const inFlightPoll = useRef<{key: string; promise: Promise<SavedPreMatchReport>} | null>(null);
  const rawSnapshot = report?.key === reportKey ? report.value : null;
  const savedData = rawSnapshot?.content?.data ?? null;
  const tr = reportLanguage(rawSnapshot?.content?.language, portalTr ? "tr" : "en") === "tr";
  const {unavailable: forecastUnavailable, forecast, onUnavailable} = useReportForecastAvailability(fixture.fixtureId, false);
  const sections = useMemo(() => reportSections.filter(section => section.id !== 1 || !forecastUnavailable), [forecastUnavailable]);
  const page = Math.max(0, sections.findIndex(section => section.id === selectedId));
  const section = sections[page];
  const activeSection = section.id;

  useEffect(() => {
    if (selectedId !== activeSection) setSelectedId(activeSection);
  }, [selectedId, activeSection]);

  useEffect(()=>{let active=true;getMe().then(profile=>{if(!active)return;setPlan(profile.plan==='No Ads Monthly'||profile.plan==='Pro Monthly'||profile.plan==='Pro Yearly'?profile.plan:'Free');}).catch(()=>{if(active)setPlan('Free');});return()=>{active=false;};},[]);
  useEffect(() => {
    let active = true;
    revision.current = undefined;
    setError(false);
    openSavedPreMatchReport(fixture.fixtureId, portalTr).then(value => {
      if (!active) return;
      revision.current = value.revision;
      setReport({key: reportKey, value});
      setOpenedKey(openKey);
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [fixture.fixtureId, portalTr, reportKey, openKey]);

  const [coachCard, setCoachCard] = useState<PostMatchCardData | null>(null);
  const needsCoachData = savedData?.teams.some(team => !('coach_name' in team) || !('coach_image_url' in team) || (!!team.coach_image_url && !portraitUrl(team.coach_image_url)));
  useEffect(() => {
    if (!needsCoachData) return;
    let active = true;
    getPreMatchCard(fixture.fixtureId).then(card => {
      if (active) setCoachCard(card);
    }).catch(() => {});
    return () => { active = false; };
  }, [fixture.fixtureId, needsCoachData]);

  const data = useMemo(() => {
    if (!savedData || !coachCard || savedData.fixture.id !== coachCard.fixture.id) return savedData;
    return {...savedData, teams: savedData.teams.map(team => {
      const coach = coachCard.teams.find(candidate => candidate.id === team.id);
      if (!coach?.coach_name || (team.coach_name && team.coach_name !== coach.coach_name)) return team;
      return {...team, coach_name: team.coach_name ?? coach.coach_name,
        coach_image_url: portraitUrl(team.coach_image_url) ?? portraitUrl(coach.coach_image_url)};
    })};
  }, [savedData, coachCard]);

  const activeAiSection = activeSection===5?'momentum':activeSection===8?'team_analysis':null;
  const reward = useReportReward(JSON.stringify(['pre-match', fixture.fixtureId, tr]),
    activeSection===1?'matchForecast':activeSection===4?'standout':activeSection===5?'momentum':activeSection===7?'opponentData':activeSection===8?'teamRisks':undefined,
    plan === 'Free');
  const rewarded = {momentum: reward.isUnlocked('momentum'), team_analysis: reward.isUnlocked('teamRisks')};
  const activeReward = !!(activeAiSection && rewarded[activeAiSection]);
  const needsPaidScope = plan !== 'Free' || activeReward;
  const sectionState = activeAiSection ? rawSnapshot?.content?.sections?.[activeAiSection] : undefined;
  const sectionReady = sectionState?.status === 'ready' && reportScopeMatches(sectionState, needsPaidScope);
  const deferredUntil = rawSnapshot?.content?.refresh_retry_after;
  const sectionDeferred = !!deferredUntil && Date.parse(deferredUntil) > Date.now();
  const sectionKey = activeAiSection ? JSON.stringify([openKey, activeAiSection, needsPaidScope, activeReward]) : null;
  const [sectionAttempt, setSectionAttempt] = useState<{key: string; firstPoll: boolean} | null>(null);
  const latestAttempt = useRef(sectionAttempt);
  latestAttempt.current = sectionAttempt;
  const hasReportData = !!savedData;
  const opened = openedKey === openKey;
  useEffect(() => {
    if (!opened || !hasReportData || !activeAiSection || !sectionKey || sectionReady || sectionDeferred) return;
    let active = true;
    setSectionAttempt(null);
    const waitForSection = () => {
      if (active) setSectionAttempt({key: sectionKey, firstPoll: true});
    };
    ensureSavedPreMatchSection(fixture.fixtureId, tr, activeAiSection, activeReward)
      .then(waitForSection, waitForSection);
    return () => { active = false; };
  }, [opened, hasReportData, activeAiSection, sectionKey, sectionReady, sectionDeferred, fixture.fixtureId, tr, activeReward]);

  const foundationPending = rawSnapshot?.status !== 'failed' && !(savedData && rawSnapshot?.content?.squad && rawSnapshot?.content?.form);
  const sectionPending = !!sectionAttempt && sectionAttempt.key === sectionKey && !sectionReady && !sectionDeferred &&
    (sectionAttempt.firstPoll || sectionState?.status !== 'failed');
  const shouldPoll = opened && (foundationPending || sectionPending);
  useEffect(() => {
    if (!shouldPoll) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      const attempt = latestAttempt.current;
      try {
        let request = inFlightPoll.current;
        if (request?.key !== openKey) {
          const promise = pollSavedPreMatchReport(fixture.fixtureId, portalTr, revision.current).finally(() => {
            if (inFlightPoll.current?.promise === promise) inFlightPoll.current = null;
          });
          request = {key: openKey, promise};
          inFlightPoll.current = request;
        }
        const value = await request.promise;
        if (!active) return;
        revision.current = value.revision;
        setReport(previous => ({
          key: reportKey,
          value: value.unchanged && previous?.key === reportKey
            ? {...previous.value, status: value.status}
            : value,
        }));
        if (attempt?.firstPoll) {
          setSectionAttempt(current => current === attempt ? {...attempt, firstPoll: false} : current);
        }
        timer = setTimeout(poll, 2000);
      } catch {
        if (active) timer = setTimeout(poll, 5000);
      }
    };
    timer = setTimeout(poll, 2000);
    return () => { active = false; clearTimeout(timer); };
  }, [shouldPoll, reportKey, openKey, fixture.fixtureId, portalTr]);

  const snapshot = useMemo(() => {
    const content = rawSnapshot?.content;
    if (!rawSnapshot || !content || !activeAiSection || !sectionDeferred || sectionReady) return rawSnapshot;
    return {...rawSnapshot, content: {...content, sections: {
      ...content.sections, [activeAiSection]: {...sectionState, status: 'failed' as const},
    }}};
  }, [rawSnapshot, activeAiSection, sectionDeferred, sectionReady, sectionState]);

  const openPlans = () => { onClose(); onOpenPlans(); };
  const renderSection = (id: number) => {
    if (!data) {
      const message = id === 0
        ? ((error || rawSnapshot?.status === 'failed') ? (tr ? 'Maç bilgileri yüklenemedi.' : 'Unable to load match details.') : (tr ? 'Maç bilgileri yükleniyor…' : 'Loading match details…'))
        : ((error || rawSnapshot?.status === 'failed') ? (tr ? 'Rapor yüklenemedi.' : 'Unable to load the report.') : (tr ? 'Rapor yükleniyor…' : 'Loading report…'));
      return <MatchReportStatus message={message} retryLabel={tr ? 'Tekrar Dene' : 'Try Again'}
        onRetry={error || rawSnapshot?.status === 'failed' ? () => setRetry(value => value + 1) : undefined} />;
    }
    const active = activeSection === id;
    const free = plan === 'Free';
    switch (id) {
      case 0: return <FixtureReportCard data={data} fixture={fixture} tr={tr} />;
      case 1: return <PreMatchForecast workspace providedForecast={forecast} onUnavailable={onUnavailable} fixtureId={fixture.fixtureId}
        tr={tr} active={active} free={free} rewarded={reward.isUnlocked('matchForecast')} onOpenPlans={openPlans} />;
      case 2: return <PreMatchLineups data={data} tr={tr} active={active} />;
      case 3: return <PreMatchFormResults data={data} tr={tr} active={active} />;
      case 4: return <PreMatchPlayers data={data} tr={tr} active={active} free={free && !reward.isUnlocked('standout')} onOpenPlans={openPlans} />;
      case 5: return <PreMatchMomentum data={data} tr={tr} free={free && !reward.isUnlocked('momentum')} onOpenPlans={openPlans} />;
      case 6: return <PreMatchScoreFlow data={data} tr={tr} />;
      case 7: return <PreMatchTeamComparison data={data} tr={tr} active={active} free={free} rewarded={reward.isUnlocked('opponentData')} onOpenPlans={openPlans} />;
      case 8: return <PreMatchTeamAnalysis data={data} tr={tr} free={free && !reward.isUnlocked('teamRisks')} onOpenPlans={openPlans} />;
      default: return null;
    }
  };

  return (
    <PreMatchReportContext.Provider value={{ snapshot, paid: plan !== 'Free', rewarded, onRetry: () => setRetry(value => value + 1) }}>
      <MatchReportWorkspace name="pre-match-report" tr={tr} sections={sections} page={page} onSelect={setSelectedId}
        onClose={onClose} identity={<FixtureReportIdentity fixture={fixture} tr={tr} />} renderSection={renderSection}
        reward={reward} onOpenPlans={openPlans} />
    </PreMatchReportContext.Provider>
  );
}
