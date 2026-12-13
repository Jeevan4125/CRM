import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { ClerkProvider } from '@clerk/react';
import PublicEntry from './PublicEntry';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim();
const application = (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <PublicEntry />
    </BrowserRouter>
  </QueryClientProvider>
);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {clerkPublishableKey
      ? (
        <ClerkProvider
          publishableKey={clerkPublishableKey}
          signInForceRedirectUrl="/sso-callback"
          signUpForceRedirectUrl="/sso-callback"
          signInFallbackRedirectUrl="/sso-callback"
          signUpFallbackRedirectUrl="/sso-callback"
        >
          {application}
        </ClerkProvider>
      )
      : application}
  </React.StrictMode>,
);
