import { formatReportPercent } from '@/utils/reportFormat';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { useMemo,useState } from 'react';
import { Pressable,StyleSheet,Text,View } from 'react-native';
import TeamReportLockedDetail from './TeamReportLockedDetail';

import type { Team } from '@/services/teamPool';
import ReportPlayerPortrait from './ReportPlayerPortrait';
type Metric={name:string;value:number|string|null};
type Report={teams:{id:number;formation?:string}[];lineups:{team_id:number;player_id:number;player_name:string;player_image_url?:string|null;position_name?:string;starter?:boolean;categories?:Record<string,Metric[]>;extra_metrics?:Metric[]}[]};
type Player={id:string;name:string;imageUrl?:string|null;position:string;appearances:number;starts:number;bench:number;minutes:number;ratingTotal:number;ratingWeight:number;rating:number|null};
type Perspective={selectionType:string;text?:string;rating?:number};
function position(value:string|undefined,tr:boolean){const p=(value||'').toLowerCase();return !tr?value||'Unknown':p.includes('goalkeeper')?'Kaleci':p.includes('defender')?'Savunma':p.includes('midfielder')?'Orta Saha':p.includes('attacker')||p.includes('forward')?'Hücum':value||'Bilinmiyor';}
export function aggregateSquad(reports:Report[],teamId:string,tr:boolean){
 const players=new Map<string,Player>(),formations=new Map<string,number>();
 for(const report of reports){
  const formation=report.teams?.find(t=>String(t.id)===String(teamId))?.formation;
  if(formation)formations.set(formation,(formations.get(formation)||0)+1);
  for(const row of report.lineups||[]){
   if(String(row.team_id)!==String(teamId))continue;
   const rawMinutes=row.categories?.contribution_impact?.find(m=>m.name==='Minutes Played')?.value;
   const minutes=rawMinutes==null?NaN:Number(rawMinutes),hasMinutes=Number.isFinite(minutes);
   if(!row.starter&&!(hasMinutes&&minutes>0))continue;
   const metrics=[...Object.values(row.categories||{}).flat(),...(row.extra_metrics||[])];
   const rawRating=metrics.find(m=>m.name.toLowerCase().includes('rating'))?.value;
   const rating=rawRating==null?NaN:Number(rawRating),id=String(row.player_id||row.player_name);
   const p=players.get(id)||{id,name:row.player_name,imageUrl:row.player_image_url,position:position(row.position_name,tr),appearances:0,starts:0,bench:0,minutes:0,ratingTotal:0,ratingWeight:0,rating:null};
   if(!p.imageUrl&&row.player_image_url)p.imageUrl=row.player_image_url;
   p.appearances++;if(row.starter)p.starts++;else if(hasMinutes&&minutes>0)p.bench++;
   if(hasMinutes)p.minutes+=minutes;
   if(Number.isFinite(rating)){const weight=hasMinutes&&minutes>0?minutes:1;p.ratingTotal+=rating*weight;p.ratingWeight+=weight;}
   players.set(id,p);
  }
 }
 const ranked=[...players.values()].map(p=>({...p,rating:p.ratingWeight?p.ratingTotal/p.ratingWeight:null})).sort((a,b)=>b.minutes-a.minutes||b.starts-a.starts||b.appearances-a.appearances);
 const positions=new Map<string,number>();for(const p of ranked)positions.set(p.position,(positions.get(p.position)||0)+1);
 const rated=ranked.filter(p=>p.minutes>=90&&p.rating!=null);
 const starters=ranked.filter(p=>p.starts>0).length,subs=ranked.filter(p=>p.bench>0).length;
 return {ranked,formations:[...formations.entries()].sort((a,b)=>b[1]-a[1]),positions:[...positions.entries()].sort((a,b)=>b[1]-a[1]),rating:rated.length?rated.reduce((sum,p)=>sum+p.rating!,0)/rated.length:null,rotation:starters+subs?Math.round(subs/(starters+subs)*100):0};
}
export default function TeamReportSquad({
  team, reports, tr, playersPage = false, perspectives = {}, onOpenLockedPlayerPlans,
}: {
  team: Team;
  reports: Report[];
  tr: boolean;
  playersPage?: boolean;
  perspectives?: Record<string, Perspective>;
  onOpenLockedPlayerPlans?: () => void;
}) {
  const { JADE, styles } = useThemedStyles(getModuleTheme);
  const [mode, setMode] = useState<'featured' | 'development'>('featured');
  const squad = useMemo(() => aggregateSquad(reports, team.id, tr), [reports, team.id, tr]);
  const locale = tr ? 'tr-TR' : 'en-GB';

  const distribution = (title: string, rows: [string, number][], total: number, unit: string) => (
    <View style={styles.panel}>
      <View style={styles.header}><Text style={styles.title}>{title}</Text></View>
      {rows.map(([name, count]) => {
        const share = total ? count / total * 100 : 0;
        return (
          <View key={name} style={styles.distributionRow}>
            <View style={styles.row}>
              <Text style={[styles.name, styles.grow]}>{name}</Text>
              <Text style={styles.caption}>{count} {unit}</Text>
              <Text style={styles.share}>{formatReportPercent(share, tr, { maximumFractionDigits: 0 })}</Text>
            </View>
            <View style={styles.track} accessible={false}>
              <View style={[styles.fill, { width: `${share}%` }]} />
            </View>
          </View>
        );
      })}
      {!rows.length && <Text style={styles.empty}>{tr ? 'Veri bulunamadı.' : 'No data available.'}</Text>}
    </View>
  );

  if (playersPage) {
    const selected = Object.entries(perspectives).filter(([, player]) => player.selectionType === mode).slice(0, 3);
    const showThirdPlayerLock = selected.length === 3 && !!onOpenLockedPlayerPlans;
    return (
      <View style={[styles.page, styles.assessments]}>
        <View style={styles.controls} accessibilityRole="tablist">
          {(['featured', 'development'] as const).map(value => (
            <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: mode === value }}
              onPress={() => setMode(value)} style={[styles.option, mode === value && styles.selected]}>
              <Text style={[styles.optionLabel, mode === value && styles.selectedLabel]}>{value === 'featured'
                ? (tr ? 'Öne Çıkan Oyuncular' : 'Standout Players')
                : (tr ? 'Gelişime Açık Oyuncular' : 'Development Players')}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.caption}>{tr
          ? 'En az 90 dakika oynayan oyuncular · Dakika ağırlıklı puan'
          : 'Players with at least 90 minutes · Minute-weighted rating'}</Text>
        {selected.slice(0, showThirdPlayerLock ? 2 : 3).map(([id, perspective]) => {
          const player = squad.ranked.find(row => row.id === id);
          const rating = perspective.rating ?? player?.rating;
          const usage = player && [
            { label: tr ? 'Oynanan Süre' : 'Time Played', value: `${Math.round(player.minutes)} ${tr ? 'dk.' : 'min'}` },
            { label: tr ? 'İlk 11' : 'Starts', value: player.starts },
            { label: tr ? 'Yedekten' : 'Substitute', value: player.bench },
          ];
          return (
            <View key={id} style={[styles.panel, selected.length > 1 && styles.assessmentCard]} testID={`team-report-assessed-player-${id}`}>
              <View style={styles.assessmentHeader}>
                <ReportPlayerPortrait workspace imageUrl={player?.imageUrl} accent={JADE} size={54} />
                <View style={styles.details}>
                  <Text style={styles.assessedName}>{player?.name}</Text>
                  {!!player?.position && <Text style={styles.caption}>{player.position}</Text>}
                </View>
                {rating != null && (
                  <View style={styles.rating}>
                    <Text style={styles.ratingValue}>{rating.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                    <Text style={styles.caption}>{tr ? 'Puan' : 'Rating'}</Text>
                  </View>
                )}
              </View>
              {usage && <View style={styles.usage}>
                {usage.map(({ label, value }) => (
                  <View key={label} style={styles.usageCell}>
                    <Text style={styles.summaryValue}>{value}</Text>
                    <Text style={styles.usageLabel}>{label}</Text>
                  </View>
                ))}
              </View>}
            </View>
          );
        })}
        {showThirdPlayerLock && <TeamReportLockedDetail tr={tr} kind="thirdSquadPlayer" onOpenPlans={onOpenLockedPlayerPlans} />}
        {!selected.length && <View style={styles.panel}><Text style={styles.empty}>{tr
          ? 'Bu grupta değerlendirmeye uygun oyuncu bulunamadı.'
          : 'No eligible players in this group.'}</Text></View>}
      </View>
    );
  }

  const summary = [
    { label: tr ? 'Sahaya Çıkan Oyuncu' : 'Players Used', value: squad.ranked.length },
    { label: tr ? '90+ Dk. Oyuncu Puanı' : '90+ Min Player Rating', value: squad.rating?.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
    { label: tr ? 'Rotasyon Seviyesi' : 'Rotation Level', value: formatReportPercent(squad.rotation, tr) },
    { label: tr ? 'En Çok Kullanılan Diziliş' : 'Most-used Formation', value: squad.formations[0]?.[0] },
  ];

  return (
    <View style={styles.page} testID="team-report-squad-summary">
      {!!team.coachName && (
        <View style={[styles.panel, styles.person]}>
          <ReportPlayerPortrait workspace imageUrl={team.coachImageUrl} accent={JADE} size={45} />
          <View style={styles.details}>
            <Text style={styles.caption}>{tr ? 'Teknik Direktör' : 'Head Coach'}</Text>
            <Text style={styles.name}>{team.coachName}</Text>
          </View>
        </View>
      )}
      <View style={styles.panel}>
        <View style={styles.header}><Text style={styles.title}>{tr ? 'Kadro Özeti' : 'Squad Summary'}</Text></View>
        {summary.map(item => (
          <View key={item.label} style={styles.summaryRow}>
            <Text style={[styles.caption, styles.grow]}>{item.label}</Text>
            <Text style={styles.summaryValue}>{item.value ?? ''}</Text>
          </View>
        ))}
      </View>
      {distribution(tr ? 'Diziliş Tercihleri' : 'Formation Choices', squad.formations,
        squad.formations.reduce((sum, [, count]) => sum + count, 0), tr ? 'maç' : 'matches')}
      {distribution(tr ? 'Pozisyon Dağılımı' : 'Position Distribution', squad.positions,
        squad.ranked.length, tr ? 'oyuncu' : 'players')}
    </View>
  );
}

const getModuleTheme = createThemedStyles(({ JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT }: ThemeColors) => ({
  JADE,
  styles: StyleSheet.create({
    page: { gap: 12 },
    panel: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    header: { paddingHorizontal: 14, paddingVertical: 12, backgroundColor: RAIL },
    title: { fontSize: 15, fontWeight: '600', color: TEXT },
    name: { color: TEXT, fontSize: 15, fontWeight: '600' },
    caption: { color: MUTED, fontSize: 13, lineHeight: 18 },
    grow: { flex: 1 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    person: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 12 },
    details: { flex: 1, gap: 4 },
    summaryRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 12, paddingHorizontal: 14, paddingVertical: 10,
      borderTopWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    summaryValue: { color: TEXT, fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
    distributionRow: { paddingHorizontal: 14, paddingVertical: 12, gap: 9, borderTopWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    share: { minWidth: 40, textAlign: 'right', fontSize: 14, fontWeight: '600', color: JADE, fontVariant: ['tabular-nums'] },
    track: { height: 5, backgroundColor: LINE },
    fill: { height: '100%', backgroundColor: JADE },
    controls: { flexDirection: 'row', padding: 4, gap: 4, borderWidth: 1, borderColor: LINE, backgroundColor: RAIL },
    option: { flex: 1, minHeight: 44, justifyContent: 'center', padding: 6, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    selected: { backgroundColor: SELECTED, borderColor: JADE },
    optionLabel: { color: MUTED, fontSize: 12, fontWeight: '600', textAlign: 'center' },
    selectedLabel: { color: JADE },
    assessments: { flexGrow: 1 },
    assessmentCard: { flexGrow: 1 },
    assessmentHeader: { flexGrow: 1, minHeight: 84, flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12, backgroundColor: RAIL },
    assessedName: { color: TEXT, fontSize: 17, lineHeight: 22, fontWeight: '600' },
    usage: { flexDirection: 'row', borderTopWidth: 1, borderColor: LINE },
    usageCell: { flex: 1, alignItems: 'flex-start', justifyContent: 'center', minHeight: 66, gap: 4, paddingHorizontal: 12, paddingVertical: 10 },
    usageLabel: { color: MUTED, fontSize: 12, lineHeight: 16 },
    rating: { borderLeftWidth: 1, borderColor: LINE, paddingLeft: 12, alignItems: 'flex-end', gap: 3 },
    ratingValue: { color: JADE, fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'] },
    empty: { color: MUTED, fontSize: 13, lineHeight: 18, padding: 14 },
  }),
}));
