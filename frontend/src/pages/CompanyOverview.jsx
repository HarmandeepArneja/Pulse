import { useState } from 'react';
import { AlertTriangle, Building2, Users } from 'lucide-react';
import { Card, ErrorState, PageHeader, RiskBadge, SegmentedControl, Skeleton, StatTile } from '../components/ui';
import { PERIOD_OPTIONS, useCompanyOverview } from '../features/analytics/api';
import { riskRank } from '../lib/risk';

// Teams needing attention first; hidden teams last.
function sortTeams(teams) {
  return [...teams].sort((a, b) => {
    if (a.suppressed !== b.suppressed) return a.suppressed ? 1 : -1;
    return riskRank(a.risk?.riskLevel) - riskRank(b.risk?.riskLevel) || a.team.name.localeCompare(b.team.name);
  });
}

function Totals({ teams }) {
  const members = teams.reduce((sum, t) => sum + t.memberCount, 0);
  const respondents = teams.reduce((sum, t) => sum + t.respondents, 0);
  const atRisk = teams.filter((t) => ['HIGH', 'CRITICAL'].includes(t.risk?.riskLevel)).length;
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
      <StatTile icon={Building2} label="Teams" value={teams.length} />
      <StatTile
        icon={Users}
        label="Participation"
        value={members ? `${Math.round((respondents / members) * 100)}%` : '–'}
        hint={`${respondents} of ${members} people checked in`}
      />
      <StatTile icon={AlertTriangle} label="Teams at high risk" value={atRisk} hint="High or critical" />
    </div>
  );
}

// The wrapper is focusable so keyboard users can scroll the table sideways on small screens.
function TeamsTable({ teams, minGroupSize }) {
  return (
    <div className="-mx-6 overflow-x-auto px-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" tabIndex={0} role="region" aria-label="Teams table">
      <table className="w-full min-w-[640px] text-left text-sm">
        <caption className="sr-only">Well-being by team, most at risk first</caption>
        <thead className="border-b border-gray-200 text-gray-600">
          <tr>
            <th scope="col" className="py-3 pr-4 font-medium">Team</th>
            <th scope="col" className="py-3 pr-4 font-medium">Risk</th>
            <th scope="col" className="py-3 pr-4 font-medium">Mood</th>
            <th scope="col" className="py-3 pr-4 font-medium">Stress</th>
            <th scope="col" className="py-3 font-medium">Participation</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 text-gray-900">
          {teams.map((row) => (
            <tr key={row.team.id}>
              <th scope="row" className="py-3 pr-4 font-medium">{row.team.name}</th>
              {row.suppressed ? (
                <td colSpan={3} className="py-3 pr-4 text-gray-600">
                  Hidden: fewer than {minGroupSize} people responded
                </td>
              ) : (
                <>
                  <td className="py-3 pr-4"><RiskBadge level={row.risk?.riskLevel} /></td>
                  <td className="py-3 pr-4">{row.summary.averageMood ?? '–'}</td>
                  <td className="py-3 pr-4">{row.summary.averageStress ?? '–'}</td>
                </>
              )}
              <td className="py-3">
                {row.participationRate}% <span className="text-gray-600">({row.respondents}/{row.memberCount})</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CompanyOverview() {
  const [days, setDays] = useState(30);
  const { data, isPending, isError, error, refetch } = useCompanyOverview(days);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Company overview"
        description="Every team at a glance. Small groups are hidden so no one can be singled out."
        actions={<SegmentedControl name="period" label="Time period" options={PERIOD_OPTIONS} value={days} onChange={setDays} />}
      />

      {isError ? (
        <Card>
          <ErrorState message={error.message} onRetry={refetch} />
        </Card>
      ) : isPending ? (
        <div className="space-y-6" aria-busy="true">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : (
        <>
          <Totals teams={data.teams} />
          <Card title="Teams" description={`Averages over the last ${days} days, on a 1 to 10 scale.`}>
            <TeamsTable teams={sortTeams(data.teams)} minGroupSize={data.minGroupSize} />
          </Card>
        </>
      )}
    </div>
  );
}

export default CompanyOverview;
