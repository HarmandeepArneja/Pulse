import { ShieldCheck } from 'lucide-react';
import { EmptyState } from '../../components/ui';

function PrivacyNotice({ minGroupSize, respondents }) {
  return (
    <EmptyState
      icon={ShieldCheck}
      title="Hidden to protect privacy"
      message={`Team results appear once at least ${minGroupSize} people have checked in during this period. So far: ${respondents}.`}
    />
  );
}

export default PrivacyNotice;
