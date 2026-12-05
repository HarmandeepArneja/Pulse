import { keepPreviousData, useQuery } from '@tanstack/react-query';
import api from '../../services/api';

export const PERIOD_OPTIONS = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
];

export function useVisibleTeams() {
  return useQuery({
    queryKey: ['analytics', 'teams'],
    queryFn: async () => (await api.get('/analytics/teams')).data.teams,
  });
}

export function useTeamAnalytics(teamId, days) {
  return useQuery({
    queryKey: ['analytics', 'team', teamId, { days }],
    queryFn: async () => (await api.get(`/analytics/teams/${teamId}`, { params: { days } })).data,
    enabled: Boolean(teamId),
    // Keep showing the old period while the new one loads, instead of flashing skeletons.
    placeholderData: keepPreviousData,
  });
}

export function useCompanyOverview(days) {
  return useQuery({
    queryKey: ['analytics', 'company', { days }],
    queryFn: async () => (await api.get('/analytics/company', { params: { days } })).data,
    placeholderData: keepPreviousData,
  });
}

// "high_workload" -> "High workload"
export function humanize(value) {
  const text = value.replaceAll('_', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatChange(change, days) {
  if (change === null || change === undefined) return 'No earlier period to compare';
  if (change === 0) return `Same as the previous ${days} days`;
  return `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change)} vs previous ${days} days`;
}

export function shortDate(isoDate) {
  // Dates from the API are UTC calendar days; format them without shifting.
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}
