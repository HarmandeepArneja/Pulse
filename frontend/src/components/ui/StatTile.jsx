import { useId } from 'react';

// A single headline number. Use for KPIs instead of a chart when the job is
// "tell me one number". The tile is a labelled group, so screen readers (and
// tests) can find "Team mood" and read its value together.
function StatTile({ label, value, hint, icon: Icon }) {
  const labelId = useId();
  return (
    <div role="group" aria-labelledby={labelId} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center gap-2 text-sm text-gray-600">
        {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
        <span id={labelId}>{label}</span>
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-gray-900">{value}</p>
      {hint && <p className="mt-1 text-sm text-gray-600">{hint}</p>}
    </div>
  );
}

export default StatTile;
