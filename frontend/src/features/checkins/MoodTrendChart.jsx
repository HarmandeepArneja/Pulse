import { useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '../../components/ui';

// Colors come from the validated series order in tailwind.config.js.
const SERIES = [
  { key: 'mood', label: 'Mood', color: '#257de0' },
  { key: 'stress', label: 'Stress', color: '#f47230' },
];

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm shadow-md">
      <p className="font-medium text-gray-900">{label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} className="flex items-center gap-2 text-gray-700">
          <span className="h-2 w-2 rounded-full" style={{ background: entry.color }} aria-hidden="true" />
          {entry.name}: {entry.value}
        </p>
      ))}
    </div>
  );
}

function Legend() {
  return (
    <ul className="flex gap-4 text-sm text-gray-700" aria-label="Legend">
      {SERIES.map((s) => (
        <li key={s.key} className="flex items-center gap-2">
          <span className="h-0.5 w-4 rounded" style={{ background: s.color }} aria-hidden="true" />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

function DataTable({ data }) {
  const rows = data.filter((d) => d.count > 0);
  return (
    <div className="max-h-72 overflow-auto">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-white text-gray-600">
          <tr>
            <th scope="col" className="py-2 font-medium">Date</th>
            <th scope="col" className="py-2 font-medium">Mood</th>
            <th scope="col" className="py-2 font-medium">Stress</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 text-gray-900">
          {rows.map((d) => (
            <tr key={d.date}>
              <td className="py-2">{d.label}</td>
              <td className="py-2">{d.mood ?? '–'}</td>
              <td className="py-2">{d.stress ?? '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Mood and stress share one 1-10 axis, so they can share one chart.
function MoodTrendChart({ data, summary }) {
  const [showTable, setShowTable] = useState(false);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Legend />
        <Button variant="ghost" className="px-2 py-1" onClick={() => setShowTable((v) => !v)} aria-pressed={showTable}>
          {showTable ? 'Show chart' : 'Show as table'}
        </Button>
      </div>

      {showTable ? (
        <DataTable data={data} />
      ) : (
        <figure>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid stroke="#e5e7eb" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#4b5563', fontSize: 12 }}
                  tickLine={false}
                  axisLine={{ stroke: '#d1d5db' }}
                  interval="preserveStartEnd"
                  minTickGap={24}
                />
                <YAxis
                  domain={[1, 10]}
                  ticks={[1, 4, 7, 10]}
                  tick={{ fill: '#4b5563', fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#9ca3af', strokeWidth: 1 }} />
                {SERIES.map((s) => (
                  <Line
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.label}
                    stroke={s.color}
                    strokeWidth={2}
                    dot={{ r: 4, fill: s.color, stroke: '#fff', strokeWidth: 2 }}
                    activeDot={{ r: 6, stroke: '#fff', strokeWidth: 2 }}
                    connectNulls
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <figcaption className="sr-only">{summary}</figcaption>
        </figure>
      )}
    </div>
  );
}

export default MoodTrendChart;
