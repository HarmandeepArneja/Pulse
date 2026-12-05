import { useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '../ui';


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

function Legend({ series }) {
  return (
    <ul className="flex gap-4 text-sm text-gray-700" aria-label="Legend">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-2">
          <span className="h-0.5 w-4 rounded" style={{ background: s.color }} aria-hidden="true" />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

function DataTable({ data, series }) {
  const rows = data.filter((row) => series.some((s) => typeof row[s.key] === 'number'));
  return (
    <div className="max-h-72 overflow-auto">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-white text-gray-600">
          <tr>
            <th scope="col" className="py-2 font-medium">Date</th>
            {series.map((s) => (
              <th key={s.key} scope="col" className="py-2 font-medium">
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 text-gray-900">
          {rows.map((row) => (
            <tr key={row.label}>
              <td className="py-2">{row.label}</td>
              {series.map((s) => (
                <td key={s.key} className="py-2">
                  {row[s.key] ?? '–'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// A line chart for 1-10 scores over time, with a legend, tooltip and a table
// view for people who can't (or prefer not to) read the chart. Every series
// must share the 1-10 scale: never put two different scales on one chart.
function TrendChart({ data, series, summary }) {
  const [showTable, setShowTable] = useState(false);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Legend series={series} />
        <Button variant="ghost" className="px-2 py-1" onClick={() => setShowTable((v) => !v)} aria-pressed={showTable}>
          {showTable ? 'Show chart' : 'Show as table'}
        </Button>
      </div>

      {showTable ? (
        <DataTable data={data} series={series} />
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
                {series.map((s) => (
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

export default TrendChart;
