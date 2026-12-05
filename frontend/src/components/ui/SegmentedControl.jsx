import { cn } from '../../lib/cn';

// A small set of mutually exclusive options (like a time range), built on
// native radio buttons so arrow keys and screen readers work out of the box.
function SegmentedControl({ name, label, options, value, onChange }) {
  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      <div className="inline-flex rounded-lg border border-gray-300 bg-white p-0.5">
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span
              className={cn(
                'block cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none',
                'peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500',
                value === option.value ? 'bg-brand-600 text-white' : 'text-gray-700 hover:bg-gray-100',
              )}
            >
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default SegmentedControl;
