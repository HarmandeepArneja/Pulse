import { Activity, CalendarCheck, Flame, LineChart as LineChartIcon, Smile } from 'lucide-react';
import { Card, EmptyState, ErrorState, PageHeader, Skeleton, StatTile } from '../components/ui';
import CheckInForm from '../features/checkins/CheckInForm';
import TrendChart from '../components/charts/TrendChart';
import { SERIES_COLORS } from '../components/charts/colors';
import { useCheckIns } from '../features/checkins/api';
import { dailySeries, summarize } from '../features/checkins/stats';
import { useCurrentUser } from '../hooks/useCurrentUser';

const HISTORY_DAYS = 30;
const SERIES = [
  { key: 'mood', label: 'Mood', color: SERIES_COLORS[0] },
  { key: 'stress', label: 'Stress', color: SERIES_COLORS[1] },
];
// Fetch twice the window shown so "vs previous 14 days" has data to compare against.
const FETCH_DAYS = 28;

function formatChange(change) {
  if (change === null) return 'Not enough history to compare yet';
  if (change === 0) return 'Same as the previous 14 days';
  const direction = change > 0 ? 'up' : 'down';
  return `${direction} ${Math.abs(change)} from the previous 14 days`;
}

function describeTrend(summary) {
  if (summary.averageMood === null) return 'No check-ins in the last 14 days.';
  return `Average mood over the last 14 days is ${summary.averageMood} out of 10, ${formatChange(summary.moodChange)}.`;
}

function StatsRow({ summary }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatTile
        icon={Smile}
        label="Average mood (14 days)"
        value={summary.averageMood ?? '–'}
        hint={formatChange(summary.moodChange)}
      />
      <StatTile icon={Activity} label="Average stress (14 days)" value={summary.averageStress ?? '–'} hint="1 is calm, 10 is overwhelmed" />
      <StatTile
        icon={Flame}
        label="Check-in streak"
        value={`${summary.streak} ${summary.streak === 1 ? 'day' : 'days'}`}
        hint={summary.checkedInToday ? 'You’ve checked in today' : 'Check in today to keep it going'}
      />
      <StatTile icon={CalendarCheck} label="Check-ins (14 days)" value={summary.recentCount} />
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-28 rounded-xl" />
      ))}
    </div>
  );
}

function EmployeeDashboard() {
  const { data: user } = useCurrentUser();
  const { data: checkIns, isPending, isError, error, refetch } = useCheckIns({ days: Math.max(HISTORY_DAYS, FETCH_DAYS) });

  const summary = checkIns ? summarize(checkIns) : null;
  const series = checkIns ? dailySeries(checkIns, HISTORY_DAYS) : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={user?.firstName ? `Hi ${user.firstName}` : 'Your well-being'}
        description="Your check-ins are private. Managers only ever see anonymized team trends."
      />

      {isError ? (
        <Card>
          <ErrorState message={error.message} onRetry={refetch} />
        </Card>
      ) : isPending ? (
        <StatsSkeleton />
      ) : (
        <StatsRow summary={summary} />
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="Daily check-in" description="Takes about 20 seconds." className="lg:col-span-2">
          <CheckInForm />
        </Card>

        <Card title="Mood and stress" description={`Last ${HISTORY_DAYS} days`} className="lg:col-span-3">
          <div aria-busy={isPending}>
            {isPending ? (
              <Skeleton className="h-80" />
            ) : isError ? (
              <p className="text-sm text-gray-600">Your history couldn’t be loaded.</p>
            ) : checkIns.length === 0 ? (
              <EmptyState
                icon={LineChartIcon}
                title="No check-ins yet"
                message="Your trend will appear here after your first check-in."
              />
            ) : (
              <TrendChart data={series} series={SERIES} summary={describeTrend(summary)} />
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

export default EmployeeDashboard;
