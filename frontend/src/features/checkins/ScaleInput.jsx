import { cn } from '../../lib/cn';

const VALUES = Array.from({ length: 10 }, (_, i) => i + 1);

// A 1-10 rating built from real radio buttons inside a fieldset. Native radios
// give keyboard support (arrow keys) and screen reader announcements for free;
// we only restyle them.
function ScaleInput({ name, legend, lowLabel, highLabel, value, onChange, required = false }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-gray-900">
        {legend}
        {!required && <span className="ml-1 font-normal text-gray-500">(optional)</span>}
      </legend>
      <div className="mt-2 grid grid-cols-10 gap-1">
        {VALUES.map((n) => (
          <label key={n} className="relative">
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              required={required}
              className="peer sr-only"
            />
            <span
              className={cn(
                'flex h-10 cursor-pointer items-center justify-center rounded-lg border text-sm font-medium transition-colors duration-150 motion-reduce:transition-none',
                'peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 peer-focus-visible:ring-offset-2',
                value === n
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50',
              )}
            >
              {n}
            </span>
          </label>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-gray-600" aria-hidden="true">
        <span>1 · {lowLabel}</span>
        <span>{highLabel} · 10</span>
      </div>
    </fieldset>
  );
}

export default ScaleInput;
