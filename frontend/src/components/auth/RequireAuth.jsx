import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@clerk/react';
import { useCurrentUser, hasRole } from '../../hooks/useCurrentUser';
import FullPageMessage from '../FullPageMessage';

// Guards a group of routes. Children render only once we know who the user is
// and that their role is high enough. These checks are for a good user
// experience; real enforcement happens on the API.
function RequireAuth({ minimumRole = 'EMPLOYEE' }) {
  const { isLoaded, isSignedIn } = useAuth();
  const { data: user, isPending, isError, error, refetch } = useCurrentUser();
  const location = useLocation();

  if (!isLoaded) return <FullPageMessage loading />;

  if (!isSignedIn) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (isPending) return <FullPageMessage loading />;

  if (isError) {
    return (
      <FullPageMessage
        title="We couldn't load your account"
        message={error.message}
        action={{ label: 'Try again', onClick: () => refetch() }}
      />
    );
  }

  if (!hasRole(user, minimumRole)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

export default RequireAuth;
