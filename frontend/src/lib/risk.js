// Most severe first; used to sort teams so the ones needing attention lead.
export const RISK_ORDER = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

export function riskRank(level) {
  const index = RISK_ORDER.indexOf(level);
  return index === -1 ? RISK_ORDER.length : index;
}
