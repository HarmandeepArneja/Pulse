import { Navigate } from 'react-router-dom';
import { SignIn, Show } from '@clerk/react';

function Login() {
  return (
    <>
      <Show when="signed-in">
        <Navigate to="/dashboard" replace />
      </Show>

      <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-blue-50 to-white px-4">
        <div className="mb-8 text-center">
          <h1 className="mb-2 text-3xl font-bold text-gray-800">Welcome to Pulse</h1>
          <p className="text-gray-600">Monitor and improve team well-being</p>
        </div>

        <SignIn routing="path" path="/login" fallbackRedirectUrl="/dashboard" />
      </main>
    </>
  );
}

export default Login;
