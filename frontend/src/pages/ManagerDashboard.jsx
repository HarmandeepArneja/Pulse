import { useState } from 'react';
import { Activity, Lightbulb, Smile, Users } from 'lucide-react';
import { Card, EmptyState, ErrorState, PageHeader, RiskBadge, SegmentedControl, Skeleton, StatTile } from '../components/ui';
import TrendChart from '../components/charts/TrendChart';
import { SERIES_COLORS } from '../components/charts/colors';
import PrivacyNotice from '../features/analytics/PrivacyNotice';
import {
  PERIOD_OPTIONS,
  formatChange,
  humanize,
  shortDate,
  useTeamAnalytics,
  useVisibleTeams,
} from '../features/analytics/api';

const SERIES = [
  { key: 'averageMood', label: 'Team mood', color: SERIES_COLORS[0] },
  { key: 'averageStress', label: 'Team stress', color: SERIES_COLORS[1] },
];

function TeamPicker({ teams, value, onChange }) {
  if (teams.length < 2) return null;
  return (
    <label className="flex items-center gap-2 text-sm text-gray-700">
      Team
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="rounded-lg border border-gray-300 bg-white py-1.5 pl-3 pr-8 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
      >
        {teams.map((team) => (
          <option key={team.id} value={team.id}>
            {team.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function Stats({ data }) {
  const { summary, risk, days } = data;
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatTile icon={Smile} label="Team mood" value={summary?.averageMood ?? '–'} hint={summary ? formatChange(summary.moodChange, days) : 'Hidden for privacy'} />
      <StatTile icon={Activity} label="Team stress" value={summary?.averageStress ?? '–'} hint={summary ? '1 is calm, 10 is overwhelmed' : 'Hidden for privacy'} />
      <StatTile
        icon={Users}
        label="Participation"
        value={`${data.participationRate}%`}
        hint={`${data.respondents} of ${data.memberCount} people checked in`}
      />
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
        <p className="text-sm text-gray-600">Burnout risk</p>
        <div className="mt-3">{data.suppressed ? <span className="text-sm text-gray-600">Hidden for privacy</span> : <RiskBadge level={risk?.riskLevel} />}</div>
        {risk && <p className="mt-2 text-sm text-gray-600">Score {risk.riskScore} of 100</p>}
      </div>
    </div>
  );
}

function RiskDetails({ risk }) {
  if (!risk) {
    return <p className="text-sm text-gray-600">No risk assessment has been run for this team yet.</p>;
  }
  return (
    <div className="space-y-5">
      {risk.factors.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-gray-900">What’s driving it</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {risk.factors.map((factor) => (
              <li key={factor} className="rounded-full bg-gray-100 px-2.5 py-0.5 text-sm text-gray-700">
                {humanize(factor)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {risk.recommendations.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-gray-900">Suggested next steps</h3>
          <ul className="mt-2 space-y-2">
            {risk.recommendations.map((tip) => (
              <li key={tip} className="flex gap-2 text-sm text-gray-700">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                {tip}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function TeamView({ teamId, days }) {
  const { data, isPending, isError, error, refetch } = useTeamAnalytics(teamId, days);

  if (isError) {
    return (
      <Card>
        <ErrorState message={error.message} onRetry={refetch} />
      </Card>
    );
  }

  if (isPending) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  const chartData = data.daily.map((day) => ({ ...day, label: shortDate(day.date) }));
  const summaryText = data.summary
    ? `Average team mood over ${days} days is ${data.summary.averageMood} out of 10. ${formatChange(data.summary.moodChange, days)}.`
    : '';

  return (
    <div className="space-y-6">
      <Stats data={data} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card
          title="Mood and stress"
          description={`Daily averages. Days with fewer than ${data.minGroupSize} responses are left out.`}
          className="lg:col-span-2"
        >
          {data.suppressed ? (
            <PrivacyNotice minGroupSize={data.minGroupSize} respondents={data.respondents} />
          ) : (
            <TrendChart data={chartData} series={SERIES} summary={summaryText} />
          )}
        </Card>
        <Card title="Risk insights">
          {data.suppressed ? (
            <PrivacyNotice minGroupSize={data.minGroupSize} respondents={data.respondents} />
          ) : (
            <RiskDetails risk={data.risk} />
          )}
        </Card>
      </div>
    </div>
  );
}

function ManagerDashboard() {
  const teams = useVisibleTeams();
  const [selectedTeamId, setSelectedTeamId] = useState(null);
  const [days, setDays] = useState(30);
  const teamId = selectedTeamId ?? teams.data?.[0]?.id;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team well-being"
        description="Anonymized trends from your team’s check-ins. You never see individual answers."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {teams.data && <TeamPicker teams={teams.data} value={teamId} onChange={setSelectedTeamId} />}
            <SegmentedControl name="period" label="Time period" options={PERIOD_OPTIONS} value={days} onChange={setDays} />
          </div>
        }
      />

      {teams.isError ? (
        <Card>
          <ErrorState message={teams.error.message} onRetry={teams.refetch} />
        </Card>
      ) : teams.isPending ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : teams.data.length === 0 ? (
        <Card>
          <EmptyState icon={Users} title="No teams yet" message="Once you’re set as the manager of a team, its trends will show up here." />
        </Card>
      ) : (
        <TeamView teamId={teamId} days={days} />
      )}
    </div>
  );
}

export default ManagerDashboard;
