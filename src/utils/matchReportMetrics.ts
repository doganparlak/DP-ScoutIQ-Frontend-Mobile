import { TURKISH_METRIC_LABELS, turkishMetricLabel } from './turkishMetricLabels';

// Metric names, order and Turkish labels used by enterprise match reports.
export const teamMetricOrder: Record<string, string[]> = {
  contribution_impact: [
    "Ball Possession %",
    "Attacks",
    "Dangerous Attacks",
    "Big Chances Created",
    "Dribble Attempts",
    "Successful Dribbles",
    "Dribble Accuracy (%)",
  ],
  shooting: [
    "Goal Attempts",
    "Goals",
    "Shots Total",
    "Shots On Target",
    "Shots On Target (%)",
    "Shots Insidebox",
    "Shots Outsidebox",
  ],
  passing: [
    "Passes",
    "Accurate Passes",
    "Accurate Passes (%)",
    "Key Passes",
    "Total Crosses",
    "Accurate Crosses",
    "Accurate Crosses (%)",
    "Long Balls",
    "Long Balls Won",
    "Long Balls Won (%)",
    "Ball Safe",
  ],
  defending: [
    "Duels Won",
    "Successful Headers",
    "Tackles",
    "Interceptions",
    "Blocked Shots",
  ],
  errors_discipline: ["Shots Off Target", "Big Chances Missed"],
};
export const expectedMetricOrder: string[] = [
  "Expected Points (xPTS)",
  "Expected Goals (xG)",
  "Expected Goals on Target (xGoT)",
  "Expected Goals Non Penalty Goals (npxG)",
  "Expected Goals Open Play (xGOP)",
  "Expected Goals Free Kicks (xGFK)",
  "Expected Goals Corners (xGC)",
  "Expected Goals Set Play (xGSP)",
  "Shooting Performance (SP)",
];
const MATCH_METRIC_LABELS_TR: Record<string, string> = {
    "Opponent Attacks": "Karşılaşılan Hücumlar",
    "Opponent Dangerous Attacks": "Karşılaşılan Tehlikeli Hücumlar",
    "Opponent Big Chances Created": "Verilen Büyük Fırsatlar",
    "Opponent Shots Total": "Yenilen Şutlar",
    "Opponent Shots On Target": "Yenilen İsabetli Şutlar",
    "Opponent Shots Insidebox": "Ceza Sahası İçinden Yenilen Şutlar",
    "Opponent Shots Outsidebox": "Ceza Sahası Dışından Yenilen Şutlar",
    "Expected Goals On Target Against (xGoTA)": "Rakibe Verilen İsabetli Şut Gol Beklentisi (xGoTA)",
    "Opponent Key Passes": "Karşılaşılan Kilit Paslar",
    "Opponent Total Crosses": "Karşılaşılan Ortalar",
    "Opponent Accurate Crosses": "Karşılaşılan İsabetli Ortalar",
    "Opponent Dribble Attempts": "Karşılaşılan Dripling Denemeleri",
    "Opponent Successful Dribbles": "Rakibin Başarılı Driplingleri",
    "Opponent Corners": "Rakibe Verilen Kornerler",
    "Opponent Big Chances Missed": "Rakibin Kaçırdığı Büyük Fırsatlar",
    "Opponent Hit Woodwork": "Rakibin Direkten Dönen Topları",
    "Opponent Shots On Target (%)": "Rakip Şut İsabet Oranı",
    "Opponent Goal Conversion (%)": "Rakip Gol Dönüşüm Oranı",
    "Opponent On Target Goal Conversion (%)": "Rakip İsabetli Şuttan Gol Dönüşüm Oranı",
    "Opponent Accurate Crosses (%)": "Rakip Orta Başarı Oranı",
    "Opponent Dribble Accuracy (%)": "Rakip Dripling Başarı Oranı",
    "Opponent Shot Quality (%)": "Rakip Şut Kalitesi",
    "Opponent On Target Shot Quality (%)": "Rakip İsabetli Şut Kalitesi",
    "Opponent Passes": "Rakibin Pas Sayısı",
    "Opponent Accurate Passes": "Rakibin İsabetli Pas Sayısı",
    "Opponent Accurate Passes (%)": "Rakip Pas Başarı Oranı",
    "Opponent Long Balls": "Rakibin Uzun Top Denemeleri",
    "Opponent Long Balls Won": "Rakibin İsabetli Uzun Topları",
    "Opponent Long Balls Won (%)": "Rakip Uzun Top Başarı Oranı",
    "Opponent Tackles Won": "Rakibin Kazandığı Müdahaleler",
    "Opponent Interceptions": "Rakibin Araya Girmeleri",
    "Opponent Counter Attacks": "Karşılaşılan Kontrataklar",
    "Opponent Saves": "Rakibin Yaptığı Kurtarışlar",
    "Dangerous Attacks Difference": "Tehlikeli Hücum Farkı",
    "Shots Difference": "Şut Farkı",
    "Shots On Target Difference": "İsabetli Şut Farkı",
    "Shot Share (%)": "Şut Payı",
    Attacks: "Hücumlar",
    "Dangerous Attacks": "Tehlikeli Hücumlar",
    "Ball Possession %": "Topa Sahip Olma (%)",
    "Big Chances Created": "Yaratılan Net Fırsatlar",
    "Dribble Accuracy (%)": "Başarılı Çalım (%)",
    "Dribble Attempts": "Çalım Denemeleri",
    "Successful Dribbles": "Başarılı Çalımlar",
    Captain: "Kaptan",
    "Fouls Drawn": "Kazanılan Fauller",
    "Minutes Played": "Oynanan Dakika",
    Rating: "Puan",
    Touches: "Topla Buluşma",
    Saves: "Kurtarışlar",
    "Saves Insidebox": "Ceza Sahası İçi Kurtarışlar",
    Punches: "Yumruklamalar",
    "Good High Claim": "Başarılı Yüksek Top Alma",
    "Goal Attempts": "Gol Girişimleri",
    Goals: "Goller",
    "Shots Insidebox": "Ceza Sahası İçinden Şutlar",
    "Shots On Target": "İsabetli Şutlar",
    "Shots On Target (%)": "İsabetli Şutlar (%)",
    "Goal Conversion (%)": "Gol Dönüşümü (%)",
    "On Target Goal Conversion (%)": "İsabetli Şuttan Gol Dönüşümü (%)",
    "Shots Outsidebox": "Ceza Sahası Dışından Şutlar",
    "Shots Total": "Toplam Şutlar",
    "Expected Goals": "Gol Beklentisi (xG)",
    "Expected Goals On Target": "İsabetli Şut Gol Beklentisi (xGoT)",
    "Expected Assists": "Asist Beklentisi (xA)",
    "Expected Assists (xA)": "Asist Beklentisi (xA)",
    "Shooting Performance": "Şut Performansı (SP)",
    Passes: "Paslar",
    "Accurate Passes": "İsabetli Paslar",
    "Accurate Passes (%)": "İsabetli Paslar (%)",
    "Accurate Crosses": "İsabetli Ortalar",
    "Accurate Crosses (%)": "İsabetli Ortalar (%)",
    "Assist Efficiency (%)": "Asist Verimliliği (%)",
    "Key Passes": "Kilit Paslar",
    "Long Balls": "Uzun Toplar",
    "Long Balls Won": "Başarılı Uzun Toplar",
    "Long Balls Won (%)": "Başarılı Uzun Toplar (%)",
    "Long Balls Won Percentage": "Başarılı Uzun Toplar (%)",
    "Total Crosses": "Toplam Ortalar",
    Assists: "Asistler",
    "Backward Passes": "Geri Paslar",
    "Passes In Final Third": "Son Üçüncü Bölge Pasları",
    "Successful Crosses Percentage": "İsabetli Ortalar (%)",
    Corners: "Kornerler",
    "Free Kicks": "Serbest Vuruşlar",
    "Goal Kicks": "Kale Vuruşları",
    Throwins: "Taç Atışları",
    Penalties: "Kullanılan Penaltılar",
    "Penalties Scored": "Atılan Penaltılar",
    "Penalties Missed": "Kaçırılan Penaltılar",
    "Penalties Won": "Kazanılan Penaltılar",
    "Penalties Committed": "Yaptırılan Penaltılar",
    "Penalties Saved": "Kurtarılan Penaltılar",
    "Blocked Shots": "Bloke Edilen Şutlar",
    "Shots Blocked": "Bloke Edilen Şutlar",
    "Duels Won": "Kazanılan İkili Mücadeleler",
    Interceptions: "Araya Girmeler",
    "Successful Headers": "Başarılı Kafa Vuruşları",
    Tackles: "Müdahaleler",
    "Tackles Won": "Kazanılan Müdahaleler",
    "Tackles Won (%)": "Kazanılan Müdahaleler (%)",
    Clearances: "Uzaklaştırmalar",
    "Ball Recovery": "Top Kazanma",
    Aerials: "Hava Topları",
    "Aerials Won": "Kazanılan Hava Topları",
    "Aerials Won (%)": "Kazanılan Hava Topları (%)",
    "Aerials Won Percentage": "Kazanılan Hava Topları (%)",
    "Total Duels": "Toplam İkili Mücadeleler",
    "Duels Won (%)": "Kazanılan İkili Mücadeleler (%)",
    "Duels Won Percentage": "Kazanılan İkili Mücadeleler (%)",
    "Big Chances Missed": "Kaçan Net Fırsatlar",
    Fouls: "Fauller",
    Offsides: "Ofsaytlar",
    "Red Cards": "Kırmızı Kartlar",
    "Shots Off Target": "İsabetsiz Şutlar",
    "Yellow Cards": "Sarı Kartlar",
    Yellowcards: "Sarı Kartlar",
    "Aerials Lost": "Kaybedilen Hava Topları",
    Dispossessed: "Baskı ile Top Kayıpları",
    "Dribbled Past": "Yenen Çalımlar",
    "Duels Lost": "Kaybedilen İkili Mücadeleler",
    "Error Lead To Goal": "Gole Yol Açan Hata",
    "Error Lead To Shot": "Şuta Yol Açan Hata",
    "Goals Conceded": "Yenen Goller",
    "Goalkeeper Goals Conceded": "Yenen Goller",
    "Possession Lost": "Top Kayıpları",
    "Expected Goals (xG)": "Gol Beklentisi (xG)",
    "Expected Goals on Target (xGoT)": "İsabetli Şut Gol Beklentisi (xGoT)",
    "Expected Goals Penalties (pxG)": "Penaltı Gol Beklentisi (pxG)",
    "Expected Goals Against (xGA)": "Yenilen Gol Beklentisi (xGA)",
    "Expected Goals Difference (xGD)": "Gol Beklentisi Farkı (xGD)",
    "Expected Goals Prevented (xGP)": "Önlenen Gol Beklentisi (xGP)",
    "Expected Points (xPTS)": "Puan Beklentisi (xPTS)",
    "Expected Goals Free Kicks (xGFK)": "Frikik Gol Beklentisi (xGFK)",
    "Expected Goals Corners (xGC)": "Korner Gol Beklentisi (xGC)",
    "Expected Goals Non Penalty Goals (npxG)":
      "Penaltı Hariç Gol Beklentisi (npxG)",
    "Expected Goals Set Play (xGSP)": "Duran Toplar Gol Beklentisi (xGSP)",
    "Expected Goals Open Play (xGOP)": "Akan Oyun Gol Beklentisi (xGOP)",
    "Shooting Performance (SP)": "Şut Performansı (SP)",
    "Shot Quality (%)": "Şut Kalitesi (%)",
    "On Target Shot Quality (%)": "İsabetli Şut Kalitesi (%)",
    "Ball Safe": "Güvenli Top",
    Injuries: "Sakatlıklar",
    "Hit Woodwork": "Direkten Dönen Toplar",
    Substitutions: "Oyuncu Değişiklikleri",
    "Chances Created": "Yaratılan Fırsatlar",
    "Cumulative Minutes Played": "Kümülatif Oynanan Dakika",
};

// Prefer the same user-facing English terminology as ScoutWise Enterprise.
const MATCH_METRIC_LABELS_EN: Record<string, string> = {
  "Saves Insidebox": "Saves Inside Box",
  "Good High Claim": "High Claims",
  "Shots Total": "Shots Attempted",
  "Expected Goals": "xG",
  "Expected Goals On Target": "xG on Target",
  Passes: "Passes Attempted",
  "Long Balls": "Long Balls Attempted",
  "Long Balls Won": "Successful Long Balls",
  "Long Balls Won (%)": "Successful Long Balls (%)",
  "Accurate Passes": "Successful Passes",
  "Accurate Passes (%)": "Successful Passes (%)",
  "Accurate Crosses": "Successful Crosses",
  "Passes In Final Third": "Passes in Final Third",
  "Goalkeeper Goals Conceded": "Goals Conceded",
  "Error Lead To Goal": "Error Leading to Goal",
  "Error Lead To Shot": "Error Leading to Shot",
  Yellowcards: "Yellow Cards",
  "Ball Recovery": "Ball Recoveries",
  Aerials: "Total Aerials",
  "On Target Goal Conversion (%)": "On-Target Goal Conversion (%)",
  "On Target Shot Quality (%)": "On-Target Shot Quality (%)",
};

// Aliases emitted by different SportMonks/report payloads resolve to one label.
const MATCH_METRIC_CANONICAL_ALIASES: Record<string, string> = {
  "Expected Goals (xG)": "Expected Goals",
  "Expected Goals on Target (xGoT)": "Expected Goals On Target",
  "Expected Goals On Target (xGoT)": "Expected Goals On Target",
  "Expected Assists (xA)": "Expected Assists",
  "Shooting Performance (SP)": "Shooting Performance",
  "On-Target to Goal Conversion (%)": "On Target Goal Conversion (%)",
  "On-Target Shot Quality (%)": "On Target Shot Quality (%)",
  "Successful Passes Percentage": "Accurate Passes (%)",
  "Accurate Passes Percentage": "Accurate Passes (%)",
  "Successful Dribbles Percentage": "Dribble Accuracy (%)",
  "Tacles Won Percentage": "Tackles Won (%)",
  "Tackles Won Percentage": "Tackles Won (%)",
  "Successful Long Passes Percentage": "Long Balls Won (%)",
  "Shots Blocked": "Blocked Shots",
  Yellowcards: "Yellow Cards",
  "Goalkeeper Goals Conceded": "Goals Conceded",
  "Long Balls Won Percentage": "Long Balls Won (%)",
  "Aerials Won Percentage": "Aerials Won (%)",
  "Duels Won Percentage": "Duels Won (%)",
  "Successful Crosses Percentage": "Accurate Crosses (%)",
  "Successful Crosses (%)": "Accurate Crosses (%)",
};

const MATCH_REPORT_SECTION_LABELS_TR: Record<string, string> = {
  "Contribution & Impact": "Katkı ve Etki",
  Shooting: "Şut",
  Passing: "Pas",
  "Set Pieces": "Duran Toplar",
  Defending: "Savunma",
  "Errors & Discipline": "Hatalar ve Disiplin",
  "Advanced Metrics": "Gelişmiş Metrikler",
  Goalkeeping: "Kalecilik",
};

function metricLookupKey(value: string) {
  return value.trim().toLocaleLowerCase("tr-TR").replace(/\s+/g, " ");
}

const MATCH_METRIC_ENGLISH_BY_TURKISH = Object.entries(
  MATCH_METRIC_LABELS_TR,
).reduce<Record<string, string>>((result, [english, turkish]) => {
  const key = metricLookupKey(turkish);
  // Keep the first entry for duplicate Turkish aliases; preferred names appear first.
  if (!result[key]) {
    result[key] = MATCH_METRIC_CANONICAL_ALIASES[english] || english;
  }
  return result;
}, {});

const MATCH_REPORT_SECTION_ENGLISH_BY_TURKISH = Object.entries(
  MATCH_REPORT_SECTION_LABELS_TR,
).reduce<Record<string, string>>((result, [english, turkish]) => {
  result[metricLookupKey(turkish)] = english;
  return result;
}, {});

export const matchMetricLabels: Record<string, Record<string, string>> = {
  en: Object.keys(MATCH_METRIC_LABELS_TR).reduce<Record<string, string>>(
    (result, english) => {
      const canonical = MATCH_METRIC_CANONICAL_ALIASES[english] || english;
      result[english] = MATCH_METRIC_LABELS_EN[canonical] || canonical;
      return result;
    },
    {},
  ),
  tr: { ...MATCH_METRIC_LABELS_TR, ...TURKISH_METRIC_LABELS },
};

export function canonicalizeMatchMetricLabel(label: string) {
  const value = String(label || "").trim();
  if (!value) return value;
  const englishFromTurkish = MATCH_METRIC_ENGLISH_BY_TURKISH[metricLookupKey(value)];
  return (
    englishFromTurkish ||
    MATCH_REPORT_SECTION_ENGLISH_BY_TURKISH[metricLookupKey(value)] ||
    MATCH_METRIC_CANONICAL_ALIASES[value] ||
    value
  );
}

export function matchMetricLabel(label: string, locale: "en" | "tr") {
  const canonical = canonicalizeMatchMetricLabel(label);
  if (locale === "tr") {
    return (
      turkishMetricLabel(label) ||
      turkishMetricLabel(canonical) ||
      MATCH_METRIC_LABELS_TR[canonical] ||
      MATCH_REPORT_SECTION_LABELS_TR[canonical] ||
      MATCH_METRIC_LABELS_TR[label] ||
      label
    );
  }
  return MATCH_METRIC_LABELS_EN[canonical] || canonical;
}

export function playerGoalsConcededLabel(label: string, locale: "en" | "tr") {
  // Keep raw metric names intact for aggregation and percentile lookups.
  if (/^(?:goalkeeper )?goals conceded(?:\.1)?$|^yen(?:il)?en goller$/i.test(label.trim())) {
    return locale === "tr" ? "Sahadayken Yenen Goller" : "On-Pitch Goals Conceded";
  }
}

export function playerMatchMetricLabel(label: string, locale: "en" | "tr") {
  return playerGoalsConcededLabel(label, locale) ?? matchMetricLabel(label, locale);
}

// Provider aliases represent the same measurement, so never add their values.
export function normalizeMatchMetrics<T extends { name: string; value?: unknown }>(metrics: T[]): T[] {
  const chosen = new Map<string, T>();
  for (const metric of metrics) {
    const name = canonicalizeMatchMetricLabel(metric.name);
    const raw = metric.value == null ? "" : String(metric.value).trim().replace(/%$/, "").trim();
    if (!name || !raw || !Number.isFinite(Number(raw))) continue;
    const previous = chosen.get(name);
    if (!previous || (metric.name.trim() === name && previous.name.trim() !== name)) chosen.set(name, metric);
  }
  return [...chosen].map(([name, metric]) => ({ ...metric, name }));
}

/** Accept stored numbers and formatted percentage values; never infer missing data as zero. */
export function hasNonZeroReportValue(value: unknown): boolean {
  if (typeof value !== 'number' && typeof value !== 'string') return false;
  const raw = typeof value === 'string' ? value.trim().replace(/%/g, '').trim().replace(',', '.') : value;
  if (raw === '') return false;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed !== 0;
}
