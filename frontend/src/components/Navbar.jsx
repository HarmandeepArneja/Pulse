import { NavLink } from 'react-router-dom';
import { UserButton } from '@clerk/react';
import { useCurrentUser, hasRole } from '../hooks/useCurrentUser';

// Each link declares the minimum role that can use it, so the menu only
// shows pages the user can actually open.
const LINKS = [
  { to: '/dashboard', label: 'My well-being', minimumRole: 'EMPLOYEE' },
  { to: '/manager', label: 'My team', minimumRole: 'MANAGER' },
  { to: '/analytics', label: 'Analytics', minimumRole: 'MANAGER' },
  { to: '/company', label: 'Company', minimumRole: 'ADMIN' },
  { to: '/integrations', label: 'Integrations', minimumRole: 'ADMIN' },
];

const linkClass = ({ isActive }) =>
  `rounded-md px-3 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
    isActive ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
  }`;

function Navbar() {
  const { data: user } = useCurrentUser();
  const links = LINKS.filter((link) => hasRole(user, link.minimumRole));

  return (
    <header className="border-b border-gray-200 bg-white">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      <nav aria-label="Main" className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <NavLink to="/dashboard" className="text-xl font-bold text-blue-600">
            Pulse
          </NavLink>
          <ul className="hidden gap-1 md:flex">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink to={link.to} className={linkClass}>
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
        <UserButton />
      </nav>
      {/* On small screens the links move to a scrollable row under the header. */}
      <nav aria-label="Main (mobile)" className="border-t border-gray-100 md:hidden">
        <ul className="flex gap-1 overflow-x-auto px-4 py-2">
          {links.map((link) => (
            <li key={link.to} className="shrink-0">
              <NavLink to={link.to} className={linkClass}>
                {link.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}

export default Navbar;
