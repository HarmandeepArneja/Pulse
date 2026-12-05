import { AlertTriangle } from 'lucide-react';
import Button from './Button';

function ErrorState({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-2 py-10 text-center">
      <AlertTriangle className="h-8 w-8 text-status-critical" aria-hidden="true" />
      <p className="font-medium text-gray-900">Something went wrong</p>
      <p className="max-w-sm text-sm text-gray-600">{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} className="mt-2">
          Try again
        </Button>
      )}
    </div>
  );
}

export default ErrorState;
