import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CheckInForm from './CheckInForm';
import api from '../../services/api';

// Replace the real HTTP client so the test never touches the network.
vi.mock('../../services/api', () => ({ default: { post: vi.fn() } }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

function renderForm() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <CheckInForm />
    </QueryClientProvider>,
  );
}

describe('CheckInForm', () => {
  beforeEach(() => {
    api.post.mockReset();
    api.post.mockResolvedValue({ data: { checkIn: { id: 'c1' } } });
  });

  it('keeps Save disabled until a mood is chosen', async () => {
    renderForm();
    const save = screen.getByRole('button', { name: 'Save check-in' });
    expect(save).toBeDisabled();

    const mood = screen.getByRole('group', { name: /how are you feeling today/i });
    await userEvent.click(within(mood).getByRole('radio', { name: '7' }));
    expect(save).toBeEnabled();
  });

  it('sends only the fields the user filled in, then resets', async () => {
    renderForm();
    const mood = screen.getByRole('group', { name: /how are you feeling today/i });
    const stress = screen.getByRole('group', { name: /stress/i });

    await userEvent.click(within(mood).getByRole('radio', { name: '8' }));
    await userEvent.click(within(stress).getByRole('radio', { name: '3' }));
    await userEvent.type(screen.getByLabelText(/anything on your mind/i), '  Good sprint  ');
    await userEvent.click(screen.getByRole('button', { name: 'Save check-in' }));

    expect(api.post).toHaveBeenCalledWith('/checkins', { moodScore: 8, stressLevel: 3, reflection: 'Good sprint' });
    expect(await screen.findByRole('button', { name: 'Save check-in' })).toBeDisabled();
  });
});

