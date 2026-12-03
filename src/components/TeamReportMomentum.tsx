import { reportPressureTones } from '@/utils/reportPressureTones';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { StyleSheet,Text,View } from 'react-native';

import type { Team } from '@/services/teamPool';
type Report={pressure?:{team_id:number;minute:number;value:number}[];events?:{team_id:number;minute:number;type:string}[]};
export function momentumRows(reports:Report[],teamId:string){
 const values=new Map<number,number[]>(),events:{minute:number;kind:string}[]=[];
 for(const report of reports){
  const own=new Map<number,number>(),opponent=new Map<number,number>();
  for(const p of report.pressure||[]){const target=String(p.team_id)===String(teamId)?own:opponent,minute=Number(p.minute);target.set(minute,(target.get(minute)||0)+Number(p.value||0));}
  for(const minute of new Set([...own.keys(),...opponent.keys()]))values.set(minute,[...(values.get(minute)||[]),(own.get(minute)||0)-(opponent.get(minute)||0)]);
  for(const e of report.events||[]){const type=String(e.type||'').toLowerCase(),isOwn=String(e.team_id)===String(teamId);const kind=type.includes('goal')?(isOwn?'for':'against'):type.includes('substitution')&&isOwn?'sub':null;if(kind)events.push({minute:Number(e.minute||0),kind});}
 }
 const points=[...values.entries()].map(([minute,v])=>({minute,value:v.reduce((a,b)=>a+b,0)/v.length}));
 return [[0,10],[11,20],[21,30],[31,40],[41,50],[51,60],[61,70],[71,80],[81,90],[91,Infinity]].map(([start,end])=>{
  const scoped=points.filter(p=>p.minute>=start&&p.minute<=end),ev=events.filter(e=>e.minute>=start&&e.minute<=end);
  return {period:start===91?'90+':`${start}–${end}`,hasData:scoped.length>0,average:scoped.length?scoped.reduce((a,p)=>a+p.value,0)/scoped.length:0,dominant:scoped.length?Math.round(scoped.filter(p=>p.value>0).length/scoped.length*100):0,goalsFor:ev.filter(e=>e.kind==='for').length,goalsAgainst:ev.filter(e=>e.kind==='against').length,substitutions:ev.filter(e=>e.kind==='sub').length};
 });
}
export default function TeamReportMomentum({ team, reports, tr }: { team: Team; reports: Report[]; tr: boolean }) {
  const { styles, tones } = useThemedStyles(getModuleTheme);
  const rows = momentumRows(reports, team.id);
  const magnitudes = rows.map(row => Math.abs(row.average)).filter(value => value > Number.EPSILON).sort((a, b) => a - b);
  const quantile = (ratio: number) => magnitudes[Math.floor((magnitudes.length - 1) * ratio)] || Number.EPSILON;
  const balanced = quantile(.25);
  const strong = quantile(.75);

  function trend(value: number) {
    if (Math.abs(value) < balanced) return { label: tr ? 'Dengeli' : 'Balanced', color: tones.balanced };
    if (value >= strong) return { label: tr ? 'Belirgin üstünlük' : 'Clear dominance', color: tones.dominant };
    if (value > 0) return { label: tr ? 'Hafif üstünlük' : 'Slight dominance', color: tones.advantage };
    if (Math.abs(value) >= strong) return { label: tr ? 'Baskı kaybı' : 'Pressure lost', color: tones.loss };
    return { label: tr ? 'Hafif gerileme' : 'Slight decline', color: tones.decline };
  }

  return (
    <View style={styles.panel}>
      <View style={styles.header}><Text style={styles.title}>{tr ? '10 Dakikalık Baskı Özeti' : '10-minute Pressure Summary'}</Text></View>
      <View style={[styles.row, styles.tableHeader]}>
        <Text style={[styles.label, styles.minute]}>{tr ? 'Dk.' : 'Min'}</Text>
        <Text style={[styles.label, styles.trend]}>{tr ? 'Baskı Eğilimi' : 'Pressure Trend'}</Text>
        <Text style={[styles.label, styles.event]}>{tr ? 'Atılan' : 'For'}</Text>
        <Text style={[styles.label, styles.event]}>{tr ? 'Yenilen' : 'Against'}</Text>
        <Text style={[styles.label, styles.event]}>{tr ? 'Değ.' : 'Subs'}</Text>
      </View>
      {rows.map(row => {
        const pressure = row.hasData ? trend(row.average) : null;
        return (
          <View key={row.period} style={styles.row}>
            <Text style={[styles.cell, styles.minute]}>{row.period}′</Text>
            <Text style={[styles.cell, styles.trend, styles.trendLabel, pressure && { color: pressure.color }]}>{pressure?.label}</Text>
            <Text style={[styles.cell, styles.event]}>{row.goalsFor}</Text>
            <Text style={[styles.cell, styles.event]}>{row.goalsAgainst}</Text>
            <Text style={[styles.cell, styles.event]}>{row.substitutions}</Text>
          </View>
        );
      })}
    </View>
  );
}

const getModuleTheme = createThemedStyles(({ JADE, LINE, MUTED, PANEL, RAIL, TEXT, mode }: ThemeColors) => ({
  tones: reportPressureTones({ JADE, mode }),
  styles: StyleSheet.create({
    panel: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    header: { padding: 14, backgroundColor: RAIL },
    title: { color: TEXT, fontSize: 15, fontWeight: '600' },
    row: { flexDirection: 'row', alignItems: 'center', minHeight: 46, paddingHorizontal: 8, paddingVertical: 8,
      borderTopWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    tableHeader: { minHeight: 38, backgroundColor: RAIL },
    cell: { fontSize: 13, lineHeight: 18, fontWeight: '500', fontVariant: ['tabular-nums'], color: TEXT },
    label: { color: MUTED, fontSize: 11, fontWeight: '600', textAlign: 'center' },
    minute: { flex: 0.85, textAlign: 'center' },
    trendLabel: { fontWeight: '600' },
    trend: { flex: 1.85, paddingHorizontal: 4, textAlign: 'left' },
    event: { flex: 0.73, textAlign: 'center' },
  }),
}));
