import type { PlayerContract } from './playerContract';
import { playerNameMatchesSearch } from './searchSuggestions';

export type PortfolioFilters = {
  values: Record<string, string>;
  status: '' | 'loan' | 'permanent';
  roles: string[];
  selections: Record<PortfolioSelectorKey, string[]>;
};

export const PORTFOLIO_SELECTOR_KEYS = ['country', 'team', 'league'] as const;
export type PortfolioSelectorKey = typeof PORTFOLIO_SELECTOR_KEYS[number];
export type PortfolioFacetPlayer = { nationality?: string; team?: string; league?: string };

export function portfolioFacetValue(player: PortfolioFacetPlayer, key: PortfolioSelectorKey) {
  return (key === 'country' ? player.nationality : player[key])?.trim() || '';
}

type PortfolioPlayer = PlayerContract & PortfolioFacetPlayer & {
  name: string;
  age?: number; form?: number; potential?: number; rolesShort: string[];
};
export function matchesPortfolioFilters(player: PortfolioPlayer, filters: PortfolioFilters): boolean {
  const { values, status, roles, selections } = filters;
  if (!playerNameMatchesSearch(player.name, values.name || '')) return false;
  if (!PORTFOLIO_SELECTOR_KEYS.every(key =>
    selections[key].length === 0 || selections[key].includes(portfolioFacetValue(player, key)),
  )) return false;
  for (const key of ['age'] as const) {
    const value = player[key];
    for (const bound of ['min', 'max'] as const) {
      const limit = values[`${key}${bound}`];
      if (!limit) continue;
      if (typeof value !== 'number' || !Number.isFinite(value)) return false;
      if (bound === 'min' ? value < Number(limit) : value > Number(limit)) return false;
    }
  }
  if (status && player.isOnLoan !== (status === 'loan')) return false;
  for (const [key, date] of [['loanEnd', player.loanEndDate], ['contractEnd', player.contractEndDate]] as const) {
    if (!values[key] || (key === 'loanEnd' && status === 'permanent')) continue;
    if (key === 'loanEnd' && player.isOnLoan !== true) return false;
    const day = date?.slice(0, 10);
    if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day > values[key]) return false;
  }
  return !roles.length || roles.some(role => player.rolesShort.includes(role));
}
