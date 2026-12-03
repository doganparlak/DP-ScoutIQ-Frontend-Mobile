export function matchReportEvent(type: string | undefined, typeId: number | undefined, tr: boolean) {
  const name = (type || '').toLowerCase().replace(/[_-]+/g, ' ');
  if (typeId === 18 || name.includes('substitution')) return { label: tr ? 'Oyuncu Değişikliği' : 'Substitution', kind: 'sub' } as const;
  if (/own\s*goal/.test(name)) return { label: tr ? 'Kendi Kalesine Gol' : 'Own Goal', kind: 'goal' } as const;
  if (/missed\s*penalty|penalty\s*missed/.test(name)) return { label: tr ? 'Kaçan Penaltı' : 'Missed Penalty', kind: 'other' } as const;
  if (/yellow\s*\/?\s*red|second\s*yellow/.test(name)) return { label: tr ? 'İkinci Sarıdan Kırmızı Kart' : 'Second Yellow Card', kind: 'red' } as const;
  if (name.includes('yellow')) return { label: tr ? 'Sarı Kart' : 'Yellow Card', kind: 'yellow' } as const;
  if (name.includes('red')) return { label: tr ? 'Kırmızı Kart' : 'Red Card', kind: 'red' } as const;
  if (name.includes('goal')) return { label: tr ? 'Gol' : 'Goal', kind: 'goal' } as const;
  if (name.includes('penalty')) return { label: tr ? 'Penaltı' : 'Penalty', kind: 'goal' } as const;
  return { label: name.includes('var') ? 'VAR' : type || (tr ? 'Maç Olayı' : 'Event'), kind: 'other' } as const;
}
