import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@clerk/react';
import api from '../services/api';

export const ROLE_RANK = { EMPLOYEE: 0, MANAGER: 1, ADMIN: 2 };

export function hasRole(user, minimumRole) {
  return Boolean(user) && ROLE_RANK[user.role] >= ROLE_RANK[minimumRole];
}

// The signed-in user's Pulse profile, including their role. The role comes
// from our database via the API, not from Clerk metadata, so the frontend and
// backend always agree on what a user may see.
export function useCurrentUser() {
  const { isSignedIn } = useAuth();

  return useQuery({
    queryKey: ['me'],
    queryFn: async () => (await api.get('/me')).data.user,
    enabled: Boolean(isSignedIn),
    staleTime: 5 * 60 * 1000,
  });
}
