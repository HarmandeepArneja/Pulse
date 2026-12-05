import { AlertOctagon, AlertTriangle, CheckCircle2, CircleAlert } from 'lucide-react';

// Risk is always shown as icon + words, never color alone, so it reads for
// color-blind users and in print.
const LEVELS = {
  LOW: { label: 'Stable', icon: CheckCircle2, color: 'text-status-good' },
  MEDIUM: { label: 'Monitoring', icon: CircleAlert, color: 'text-status-warning' },
  HIGH: { label: 'High risk', icon: AlertTriangle, color: 'text-status-serious' },
  CRITICAL: { label: 'Critical', icon: AlertOctagon, color: 'text-status-critical' },
};

function RiskBadge({ level }) {
  const config = LEVELS[level];
  if (!config) return <span className="text-sm text-gray-600">No assessment yet</span>;
  const Icon = config.icon;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-sm font-medium text-gray-900">
      <Icon className={`h-4 w-4 ${config.color}`} aria-hidden="true" />
      {config.label}
    </span>
  );
}

export default RiskBadge;
