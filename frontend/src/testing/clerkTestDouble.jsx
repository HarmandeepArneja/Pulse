/* eslint-disable react-refresh/only-export-components -- must mirror the exports of @clerk/react */
// FOR END-TO-END TESTS ONLY. Stands in for @clerk/react when the app is built
// with `vite --mode e2e` (see vite.config.mjs), so Playwright can sign in as
// any test user without a Clerk account. The "token" is the user's email,
// which the API accepts only when it runs with AUTH_MODE=test. Production
// builds never include this file.
import { useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';

const STORAGE_KEY = 'pulse:e2e-user';
const listeners = new Set();

function readUser() {
  return window.localStorage.getItem(STORAGE_KEY);
}

function setUser(email) {
  if (email) window.localStorage.setItem(STORAGE_KEY, email);
  else window.localStorage.removeItem(STORAGE_KEY);
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function useSignedInEmail() {
  return useSyncExternalStore(subscribe, readUser);
}

export function ClerkProvider({ children }) {
  return children;
}

export function useAuth() {
  const email = useSignedInEmail();
  return { isLoaded: true, isSignedIn: Boolean(email) };
}

export async function getToken() {
  return readUser();
}

export function Show({ when, children }) {
  const signedIn = Boolean(useSignedInEmail());
  return (when === 'signed-in') === signedIn ? children : null;
}

export function SignIn({ fallbackRedirectUrl = '/dashboard' }) {
  const [email, setEmail] = useState('');
  const navigate = useNavigate();
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setUser(email.trim());
        navigate(fallbackRedirectUrl);
      }}
      className="flex w-full max-w-sm flex-col gap-3 rounded-xl border border-gray-200 bg-white p-6"
    >
      <label htmlFor="e2e-email" className="text-sm font-medium">
        Test user email
      </label>
      <input
        id="e2e-email"
        type="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        className="rounded-lg border border-gray-300 px-3 py-2"
      />
      <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-white">
        Sign in
      </button>
    </form>
  );
}

export function UserButton() {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => {
        setUser(null);
        navigate('/login');
      }}
      className="text-sm text-gray-700 underline"
    >
      Sign out
    </button>
  );
}
