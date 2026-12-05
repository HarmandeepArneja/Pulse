import axios from 'axios';
import { getToken } from '@clerk/react';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3001/api',
});

// Attach the Clerk session token to every request. The backend verifies it,
// so the browser never has to be trusted about who the user is.
api.interceptors.request.use(async (config) => {
  const token = await getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Turn API failures into one predictable shape for the UI.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.error?.message ?? 'Could not reach the Pulse server. Please try again.';
    return Promise.reject(Object.assign(new Error(message), { status: error.response?.status }));
  },
);

export default api;
