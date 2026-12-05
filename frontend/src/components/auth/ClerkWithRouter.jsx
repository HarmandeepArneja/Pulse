import { useNavigate } from 'react-router-dom';
import { ClerkProvider } from '@clerk/react';

// Lets Clerk's components navigate with React Router instead of full page loads.
function ClerkWithRouter({ publishableKey, children }) {
  const navigate = useNavigate();
  return (
    <ClerkProvider
      publishableKey={publishableKey}
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
      afterSignOutUrl="/login"
    >
      {children}
    </ClerkProvider>
  );
}

export default ClerkWithRouter;
