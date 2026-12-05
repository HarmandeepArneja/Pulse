import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import FullPageMessage from './FullPageMessage';

function AppLayout() {
  return (
    <>
      <Navbar />
      <main id="main" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Shown while a lazily loaded page downloads; the navbar stays put. */}
        <Suspense fallback={<FullPageMessage loading />}>
          <Outlet />
        </Suspense>
      </main>
    </>
  );
}

export default AppLayout;
