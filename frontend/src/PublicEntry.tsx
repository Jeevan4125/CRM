import { lazy, Suspense, useEffect, useLayoutEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { PublicLandingPage } from './components/PublicLandingPage';
import { PublicInfoPage } from './components/PublicInfoPage';
import { CookieConsent } from './components/CookieConsent';
import { PublicLegalPage } from './components/PublicLegalPage';
import { CrmAssistantWidget } from './components/CrmAssistantWidget';
import { publicInfoPages, publicLegalPages } from './components/publicSiteContent';
import { restoreSession } from './lib/crmApi';

const App = lazy(() => import('./App'));

export default function PublicEntry() {
  const location = useLocation();
  const isPublicRoute = location.pathname === '/'
    || location.pathname in publicInfoPages
    || location.pathname in publicLegalPages;
  const isAuthenticationRoute = ['/login', '/register', '/reset-password', '/verify-email', '/sso-callback'].includes(location.pathname);
  const [publicAuth, setPublicAuth] = useState<{ locationKey: string; authenticated: boolean } | null>(null);

  useLayoutEffect(() => {
    if (isPublicRoute) document.documentElement.dataset.theme = 'light';
  }, [isPublicRoute]);

  useEffect(() => {
    if (!isPublicRoute) return;
    let active = true;
    restoreSession().then((authenticated) => {
      if (active) setPublicAuth({ locationKey: location.key, authenticated });
    });
    return () => {
      active = false;
    };
  }, [isPublicRoute, location.key]);

  if (location.pathname === '/') {
    const authenticated = publicAuth?.locationKey === location.key && publicAuth.authenticated;
    return (
      <>
        <PublicLandingPage authenticated={authenticated} />
        <CookieConsent />
        <CrmAssistantWidget />
      </>
    );
  }

  if (location.pathname in publicInfoPages) {
    const authenticated = publicAuth?.locationKey === location.key && publicAuth.authenticated;
    return (
      <>
        <PublicInfoPage authenticated={authenticated} pathname={location.pathname} />
        <CookieConsent />
        <CrmAssistantWidget />
      </>
    );
  }

  if (location.pathname in publicLegalPages) {
    const authenticated = publicAuth?.locationKey === location.key && publicAuth.authenticated;
    return (
      <>
        <PublicLegalPage authenticated={authenticated} pathname={location.pathname} />
        <CookieConsent />
        <CrmAssistantWidget />
      </>
    );
  }

  return (
    <>
      <Suspense fallback={<main className="auth-shell"><section className="auth-panel"><div className="auth-card"><p>Loading your workspace...</p></div></section></main>}>
        <App />
      </Suspense>
      <CookieConsent />
      {!isAuthenticationRoute && <CrmAssistantWidget />}
    </>
  );
}
