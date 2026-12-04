import { TURKISH_METRIC_LABELS, turkishMetricLabel } from './turkishMetricLabels';
import type {TFunction} from 'i18next';
import {canonicalizeMatchMetricLabel, matchMetricLabel, playerGoalsConcededLabel} from './matchReportMetrics';
import {formatNarrativeNumbers} from './narrativeNumbers';
import {canonicalizeEnterpriseMetricLabel,ERRORS_DISCIPLINE_METRICS} from './proSpiderRanges';
export const FIT_METRIC_LABELS:Record<string,Record<string,string>>={"en": {}, "tr": {"Attacks": "Hücumlar", "Dangerous Attacks": "Tehlikeli Hücumlar", "Ball Possession %": "Topa Sahip Olma (%)", "Goal Attempts": "Gol Girişimleri", "Shots Insidebox": "Ceza Sahası İçinden Şutlar", "Shots Outsidebox": "Ceza Sahası Dışından Şutlar", "Expected Assists": "Asist Beklentisi (xA)", "Expected Assists (xA)": "Asist Beklentisi (xA)", "Corners": "Kornerler", "Free Kicks": "Serbest Vuruşlar", "Goal Kicks": "Kale Vuruşları", "Throwins": "Taç Atışları", "Successful Headers": "Başarılı Kafa Vuruşları", "Goals Conceded": "Yenen Goller", "Goalkeeper Goals Conceded": "Yenen Goller", "Expected Goals Penalties (pxG)": "Penaltı Gol Beklentisi (pxG)", "Expected Goals Difference (xGD)": "Gol Beklentisi Farkı (xGD)", "Expected Goals Prevented (xGP)": "Önlenen Gol Beklentisi (xGP)", "Expected Points (xPTS)": "Puan Beklentisi (xPTS)", "Expected Goals Free Kicks (xGFK)": "Frikik Gol Beklentisi (xGFK)", "Expected Goals Corners (xGC)": "Korner Gol Beklentisi (xGC)", "Expected Goals Non Penalty Goals (npxG)": "Penaltı Hariç Gol Beklentisi (npxG)", "Expected Goals Set Play (xGSP)": "Duran Toplar Gol Beklentisi (xGSP)", "Expected Goals Open Play (xGOP)": "Akan Oyun Gol Beklentisi (xGOP)", "Ball Safe": "Güvenli Top", "Injuries": "Sakatlıklar", "Substitutions": "Oyuncu Değişiklikleri", "Chances Created": "Yaratılan Şanslar", "Cumulative Minutes Played": "Kümülatif Oynanan Dakika", ...TURKISH_METRIC_LABELS}};
const negative=new Set<string>(ERRORS_DISCIPLINE_METRICS.map(canonicalizeEnterpriseMetricLabel));
export function fitMetricWinner(metric:string,values:(number|undefined)[]){if(values.length<2||values.some(v=>v===undefined||!Number.isFinite(v)))return -1;const numbers=values as number[];const best=negative.has(canonicalizeEnterpriseMetricLabel(metric))?Math.min(...numbers):Math.max(...numbers);return numbers.filter(v=>v===best).length===1?numbers.indexOf(best):-1;}
export function fitMetricLabel(metric: string, lang: 'tr' | 'en', t: TFunction, team = false): string {
  const reportMetric = canonicalizeMatchMetricLabel(metric);
  const spiderMetric = canonicalizeEnterpriseMetricLabel(metric);
  const conceded = playerGoalsConcededLabel(metric, lang);
  if (conceded) return team ? matchMetricLabel('Goals Conceded', lang) : conceded;

  const labels = new Set([metric, reportMetric, spiderMetric]);
  for (const label of labels) {
    const fitLabel = lang === 'tr' ? turkishMetricLabel(label) ?? FIT_METRIC_LABELS.tr[label] : undefined;
    if (fitLabel) return fitLabel;
  }
  for (const label of labels) {
    const translation: unknown = t(`metric.${label}`, {lng: lang, fallbackLng: false, defaultValue: ''});
    if (typeof translation === 'string' && translation && translation !== label) return translation;
  }
  return matchMetricLabel(metric, lang);
}

export function localizeFitNarrative(text:string,tr:boolean){text=formatNarrativeNumbers(text,tr?'tr':'en');if(!tr)return text;const labels=FIT_METRIC_LABELS.tr;return Object.keys(labels).sort((a,b)=>b.length-a.length).reduce((value,name)=>value.replace(new RegExp('(?<![\\p{L}\\p{N}_])'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}_])','giu'),labels[name]),text);}
