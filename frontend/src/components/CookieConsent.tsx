import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { publicLegalPages } from './publicSiteContent';

const CONSENT_STORAGE_KEY = 'nexora.cookie-consent.v1';
export const OPEN_COOKIE_SETTINGS_EVENT = 'nexora:open-cookie-settings';

type ConsentChoice = 'accepted' | 'rejected';
type ConsentView = 'prompt' | 'preferences';

type ConsentState = {
  isOpen: boolean;
  view: ConsentView;
  hideOnLegalRoute: boolean;
  storageError: string;
};

export function CookieSettingsButton() {
  return (
    <button
      type="button"
      className="public-cookie-settings-link"
      onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT))}
    >
      Cookie settings
    </button>
  );
}

function isConsentChoice(value: string | null): value is ConsentChoice {
  return value === 'accepted' || value === 'rejected';
}

function getInitialConsentState(): ConsentState {
  try {
    const savedChoice = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return {
      isOpen: !isConsentChoice(savedChoice),
      view: 'prompt',
      hideOnLegalRoute: false,
      storageError: '',
    };
  } catch {
    return {
      isOpen: true,
      view: 'prompt',
      hideOnLegalRoute: false,
      storageError: 'Your browser did not allow us to read your saved choice. Choose an option below; it may not persist after you leave.',
    };
  }
}

export function CookieConsent() {
  const location = useLocation();
  const [consent, setConsent] = useState(getInitialConsentState);
  const isHiddenForPolicy = consent.hideOnLegalRoute && location.pathname in publicLegalPages;
  const isVisible = consent.isOpen && !isHiddenForPolicy;

  useEffect(() => {
    const handleOpenSettings = () => setConsent((current) => ({
      ...current,
      isOpen: true,
      view: 'preferences',
      hideOnLegalRoute: false,
    }));
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpenSettings);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpenSettings);
  }, []);

  function saveChoice(nextChoice: ConsentChoice) {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, nextChoice);
    } catch (error) {
      console.error('Unable to save cookie preferences to browser storage.', error);
      setConsent((current) => ({
        ...current,
        isOpen: true,
        storageError: 'We could not save your choice in this browser. Check your browser storage settings and try again.',
      }));
      return;
    }

    setConsent({
      isOpen: false,
      view: 'prompt',
      hideOnLegalRoute: false,
      storageError: '',
    });
  }

  function showPreferences() {
    setConsent((current) => ({ ...current, view: 'preferences' }));
  }

  function hideForPolicyPage() {
    setConsent((current) => ({ ...current, hideOnLegalRoute: true }));
  }

  if (!isVisible) return null;

  return (
    <aside className="public-cookie-banner" aria-labelledby="public-cookie-title" role="region">
      <div className="public-cookie-copy">
        <p className="public-cookie-eyebrow">Cookie choices</p>
        <h2 id="public-cookie-title">
          {consent.view === 'prompt' ? 'Your privacy matters' : 'Cookie preferences'}
        </h2>
        {consent.view === 'prompt' ? (
          <p id="public-cookie-description">
            Essential authentication cookies keep sign-in working. Optional analytics and advertising cookies are not configured in this app.
            Read our <Link to="/cookie-policy" onClick={hideForPolicyPage}>Cookie Policy</Link> and{' '}
            <Link to="/privacy-policy" onClick={hideForPolicyPage}>Privacy Policy</Link>. You can change your choice later in Cookie settings.
          </p>
        ) : (
          <div className="public-cookie-preferences">
            <p><strong>Essential authentication</strong><span>Always active to keep sign-in working.</span></p>
            <p><strong>Optional analytics and advertising</strong><span>Not configured in this app. Your choice is saved for this browser.</span></p>
          </div>
        )}
        {consent.storageError && <p className="public-cookie-error" role="alert">{consent.storageError}</p>}
      </div>
      <div className="public-cookie-actions">
        {consent.view === 'prompt' ? (
          <>
            <button type="button" className="public-button public-button-secondary" onClick={showPreferences}>
              Preferences
            </button>
            <button type="button" className="public-button public-button-primary" onClick={() => saveChoice('accepted')}>
              Accept
            </button>
          </>
        ) : (
          <>
            <button type="button" className="public-button public-button-secondary" onClick={() => saveChoice('rejected')}>
              Reject optional
            </button>
            <button type="button" className="public-button public-button-primary" onClick={() => saveChoice('accepted')}>
              Accept all
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
