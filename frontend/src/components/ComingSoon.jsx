import { Sparkles } from 'lucide-react';
import { Card, EmptyState, PageHeader } from './ui';

function ComingSoon({ title, description, message }) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} description={description} />
      <Card>
        <EmptyState icon={Sparkles} title="Coming soon" message={message} />
      </Card>
    </div>
  );
}

export default ComingSoon;
