import { useId, useState } from 'react';
import toast from 'react-hot-toast';
import { Button } from '../../components/ui';
import ScaleInput from './ScaleInput';
import { useCreateCheckIn } from './api';

const MAX_REFLECTION = 1000;
const EMPTY = { moodScore: null, energyLevel: null, stressLevel: null, reflection: '' };

// Only send fields the user actually filled in; the API treats the rest as optional.
function toPayload(form) {
  const payload = { moodScore: form.moodScore };
  if (form.energyLevel) payload.energyLevel = form.energyLevel;
  if (form.stressLevel) payload.stressLevel = form.stressLevel;
  if (form.reflection.trim()) payload.reflection = form.reflection.trim();
  return payload;
}

function CheckInForm() {
  const [form, setForm] = useState(EMPTY);
  const createCheckIn = useCreateCheckIn();
  const reflectionId = useId();
  const counterId = useId();

  const update = (field) => (value) => setForm((current) => ({ ...current, [field]: value }));

  const handleSubmit = (event) => {
    event.preventDefault();
    createCheckIn.mutate(toPayload(form), {
      onSuccess: () => {
        toast.success('Check-in saved. Thanks for taking a moment.');
        setForm(EMPTY);
      },
      onError: (error) => toast.error(error.message),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <ScaleInput
        name="moodScore"
        legend="How are you feeling today?"
        lowLabel="Rough"
        highLabel="Great"
        value={form.moodScore}
        onChange={update('moodScore')}
        required
      />
      <ScaleInput
        name="energyLevel"
        legend="Energy"
        lowLabel="Drained"
        highLabel="Energized"
        value={form.energyLevel}
        onChange={update('energyLevel')}
      />
      <ScaleInput
        name="stressLevel"
        legend="Stress"
        lowLabel="Calm"
        highLabel="Overwhelmed"
        value={form.stressLevel}
        onChange={update('stressLevel')}
      />

      <div>
        <label htmlFor={reflectionId} className="text-sm font-medium text-gray-900">
          Anything on your mind? <span className="font-normal text-gray-500">(optional)</span>
        </label>
        <textarea
          id={reflectionId}
          aria-describedby={counterId}
          rows={3}
          maxLength={MAX_REFLECTION}
          value={form.reflection}
          onChange={(event) => update('reflection')(event.target.value)}
          className="mt-2 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        <p id={counterId} className="mt-1 text-right text-xs text-gray-600">
          {form.reflection.length}/{MAX_REFLECTION}
        </p>
      </div>

      <div className="flex items-center justify-between gap-4">
        <p className="text-xs text-gray-600">Only you can see your individual check-ins.</p>
        <Button type="submit" disabled={!form.moodScore || createCheckIn.isPending}>
          {createCheckIn.isPending ? 'Saving…' : 'Save check-in'}
        </Button>
      </div>
    </form>
  );
}

export default CheckInForm;
