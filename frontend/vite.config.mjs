import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // In end-to-end test mode, swap Clerk for a local test double so tests can
  // sign in as any seeded user. Every other mode uses the real @clerk/react.
  resolve:
    mode === 'e2e'
      ? { alias: { '@clerk/react': fileURLToPath(new URL('./src/testing/clerkTestDouble.jsx', import.meta.url)) } }
      : {},
  server: {
    port: 3000,
    // Forward API calls to the local backend, mirroring how Vercel serves
    // the API from the same domain in production.
    proxy: { '/api': 'http://localhost:3001' },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
  },
}));
