import { cn } from '../../lib/cn';

// Placeholder shaped like the content that is loading, so the page doesn't
// jump around when data arrives.
function Skeleton({ className }) {
  return <div className={cn('animate-pulse rounded-md bg-gray-200 motion-reduce:animate-none', className)} aria-hidden="true" />;
}

export default Skeleton;
