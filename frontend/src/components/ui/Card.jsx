import { useId } from 'react';
import { cn } from '../../lib/cn';

// A titled section. The title also becomes the section's accessible name, so
// screen reader users can jump between cards by landmark.
function Card({ title, description, actions, className, children }) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={title ? titleId : undefined}
      className={cn('rounded-xl border border-gray-200 bg-white p-6 shadow-sm', className)}
    >
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            {title && (
              <h2 id={titleId} className="text-lg font-medium text-gray-900">
                {title}
              </h2>
            )}
            {description && <p className="mt-1 text-sm text-gray-600">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export default Card;
