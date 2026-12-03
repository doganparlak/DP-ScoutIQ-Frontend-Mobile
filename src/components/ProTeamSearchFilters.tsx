import type { TeamFilters, TeamOptions } from '@/services/teamPool';
import { View, useWindowDimensions } from 'react-native';
import PortfolioSelectionField from './PortfolioSelectionField';
import { ProFilterInput } from './ProWorkspaceControls';

export default function ProTeamSearchFilters({ filters, options, onChange, disabled, tr, showTeam = true }: {
  filters: TeamFilters;
  options: TeamOptions;
  onChange: (key: keyof TeamFilters, value: string) => void;
  disabled: boolean;
  tr: boolean;
  showTeam?: boolean;
}) {
  const { width, fontScale } = useWindowDimensions();
  return (
    <View style={{ gap: 10 }}>
      {showTeam && <ProFilterInput workspace testID="pro-fit-team-input" label={tr ? 'Takım' : 'Team'} value={filters.team}
        onChange={value => onChange('team', value)} placeholder={tr ? 'Takım ara' : 'Search team'} options={options.teams} disabled={disabled} />}
      <View style={{ flexDirection: width / Math.max(fontScale, 1) < 330 ? 'column' : 'row', gap: 10 }}>
        {(['country', 'league'] as const).map(key => (
          <PortfolioSelectionField key={key} testID={`pro-fit-filter-${key}`} single disabled={disabled}
            label={key === 'country' ? (tr ? 'Ülke' : 'Country') : (tr ? 'Lig' : 'League')}
            placeholder={tr ? 'Tümü' : 'All'} options={[...new Set([...(key === 'country' ? options.countries : options.leagues), ...[filters[key]].filter(Boolean)])]}
            value={filters[key] ? [filters[key]] : []} onChange={values => onChange(key, values[0] ?? '')} />
        ))}
      </View>
    </View>
  );
}
