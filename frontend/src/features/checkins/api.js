import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';

// Query keys identify cached data. Every check-in query starts with
// 'checkins', so one invalidate call refreshes all of them after a save.
const checkInKeys = {
  all: ['checkins'],
  list: (days) => ['checkins', { days }],
};

export function useCheckIns({ days }) {
  return useQuery({
    queryKey: checkInKeys.list(days),
    queryFn: async () => (await api.get('/checkins', { params: { days } })).data.checkIns,
  });
}

export function useCreateCheckIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input) => (await api.post('/checkins', input)).data.checkIn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: checkInKeys.all }),
  });
}
