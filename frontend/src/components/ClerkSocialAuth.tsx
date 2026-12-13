import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { HandleSSOCallback, TaskChooseOrganization, useAuth, useSession, useSignIn } from '@clerk/react';
import { GitBranch } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { exchangeClerkSession } from '../lib/crmApi';
import './ClerkSocialAuth.css';

type Provider = {
  label: string;
  strategy: 'oauth_google' | 'oauth_microsoft' | 'oauth_github';
};

const providers: Provider[] = [
  { label: 'Google', strategy: 'oauth_google' },
  { label: 'Microsoft', strategy: 'oauth_microsoft' },
  { label: 'GitHub', strategy: 'oauth_github' },
];

type SocialAuthContext = {
  flow?: 'login' | 'register';
  organizationName?: string;
  role?: string;
  invitationToken?: string;
};

function GoogleMark() {
  return <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(0 5)" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.73 7.18l7.66 5.94c4.47-4.13 7.11-10.2 7.11-17.59Z" transform="translate(0 -1)" /><path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.2a23.9 23.9 0 0 0 0 21.58l7.98-6.2Z" transform="translate(0 0)" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.67-5.94c-2.13 1.43-4.86 2.28-8.23 2.28-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.2C6.51 42.62 14.62 48 24 48Z" transform="translate(0 -2)" /></svg>;
}

function MicrosoftMark() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#f25022" d="M1 1h10v10H1z" /><path fill="#7fba00" d="M13 1h10v10H13z" /><path fill="#00a4ef" d="M1 13h10v10H1z" /><path fill="#ffb900" d="M13 13h10v10H13z" /></svg>;
}

function ProviderMark({ provider }: { provider: Provider['label'] }) {
  if (provider === 'Google') return <GoogleMark />;
  if (provider === 'Microsoft') return <MicrosoftMark />;
  return <GitBranch size={18} aria-hidden="true" />;
}

function ProviderButtons({
  isRegister,
  organizationName,
  role,
  invitationToken,
}: {
  isRegister: boolean;
  organizationName: string;
  role: string;
  invitationToken?: string;
}) {
  const { signIn } = useSignIn();
  const { session, isLoaded: sessionLoaded } = useSession();
  const { signOut } = useAuth();
  const [busyProvider, setBusyProvider] = useState('');
  const [error, setError] = useState('');
  const attemptId = useRef(0);
  const timeoutId = useRef<number | null>(null);

  useEffect(() => () => {
    attemptId.current += 1;
    if (timeoutId.current !== null) window.clearTimeout(timeoutId.current);
  }, []);

  async function begin(provider: Provider) {
    if (!sessionLoaded) {
      setError('Social sign-in is still loading. Try again in a moment.');
      return;
    }
    if (!signIn && !session) {
      setError('Social sign-in is still loading. Try again in a moment.');
      return;
    }
    if (isRegister && !organizationName.trim() && !invitationToken) {
      setError('Enter your company or workspace name before continuing with social sign-in.');
      return;
    }

    setBusyProvider(provider.label);
    setError('');
    const currentAttempt = ++attemptId.current;
    timeoutId.current = window.setTimeout(() => {
      if (attemptId.current !== currentAttempt) return;
      attemptId.current += 1;
      timeoutId.current = null;
      sessionStorage.removeItem('enzo.clerk-auth-context');
      setBusyProvider('');
      setError('Sign-in timed out. Please try again.');
    }, 15_000);

    try {
      sessionStorage.setItem('enzo.clerk-auth-context', JSON.stringify({
        flow: isRegister ? 'register' : 'login',
        organizationName,
        role,
        invitationToken,
      } satisfies SocialAuthContext));
      if (session) await signOut(() => {}, { sessionId: session.id });
      if (attemptId.current !== currentAttempt) return;

      const callbackUrl = `${window.location.origin}/sso-callback`;
      const result = await signIn.sso({
        strategy: provider.strategy,
        redirectUrl: callbackUrl,
        redirectCallbackUrl: callbackUrl,
        oidcPrompt: provider.strategy === 'oauth_google' ? 'select_account' : undefined,
      });
      if (attemptId.current !== currentAttempt) return;
      if (result.error) {
        if (timeoutId.current !== null) window.clearTimeout(timeoutId.current);
        timeoutId.current = null;
        sessionStorage.removeItem('enzo.clerk-auth-context');
        setBusyProvider('');
        setError('Unable to start provider sign-in. Check the Clerk provider configuration and try again.');
      }
    } catch (reason) {
      if (attemptId.current !== currentAttempt) return;
      if (timeoutId.current !== null) window.clearTimeout(timeoutId.current);
      timeoutId.current = null;
      sessionStorage.removeItem('enzo.clerk-auth-context');
      setBusyProvider('');
      setError(reason instanceof Error ? reason.message : 'Unable to start social sign-in.');
    }
  }

  return (
    <div className="clerk-social-options">
      <div className="clerk-social-divider"><span>or continue with</span></div>
      <div className="clerk-social-buttons">
        {providers.map((provider) => (
          <button
            key={provider.strategy}
            className="clerk-social-button"
            type="button"
            disabled={Boolean(busyProvider)}
            onClick={() => void begin(provider)}
          >
            <ProviderMark provider={provider.label} />
            <span>{busyProvider === provider.label ? 'Connecting...' : provider.label}</span>
          </button>
        ))}
      </div>
      {error && <p className="auth-error clerk-social-error" role="alert">{error}</p>}
    </div>
  );
}

function loadSocialAuthContext(): SocialAuthContext {
  const raw = sessionStorage.getItem('enzo.clerk-auth-context');
  if (!raw) return {};
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error('Saved sign-in details are invalid. Return to sign-in and try again.');
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Saved sign-in details are invalid. Return to sign-in and try again.');
  }
  const context = value as Record<string, unknown>;
  for (const key of ['flow', 'organizationName', 'role', 'invitationToken']) {
    if (context[key] !== undefined && typeof context[key] !== 'string') {
      throw new Error('Saved sign-in details are invalid. Return to sign-in and try again.');
    }
  }
  if (context.flow !== undefined && context.flow !== 'login' && context.flow !== 'register') {
    throw new Error('Saved sign-in details are invalid. Return to sign-in and try again.');
  }
  return {
    flow: context.flow as SocialAuthContext['flow'],
    organizationName: context.organizationName as string | undefined,
    role: context.role as string | undefined,
    invitationToken: context.invitationToken as string | undefined,
  };
}

function getSocialAuthFormPath(): '/login' | '/register' {
  const raw = sessionStorage.getItem('enzo.clerk-auth-context');
  if (!raw) return '/login';
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (reason) {
    if (reason instanceof SyntaxError) return '/login';
    throw reason;
  }
  if (typeof value === 'object' && value !== null && !Array.isArray(value) && 'flow' in value && value.flow === 'register') {
    return '/register';
  }
  return '/login';
}

export function ClerkOAuthCallback({
  configured,
  onAuthenticated,
}: {
  configured: boolean;
  onAuthenticated: (newWorkspace?: boolean, newUser?: boolean) => void;
}) {
  const navigate = useNavigate();
  const { session: clerkSession, isLoaded: clerkSessionLoaded } = useSession();
  const exchangeInProgress = useRef(false);
  const [pendingOrganizationChoice, setPendingOrganizationChoice] = useState(false);
  const [sessionToken, setSessionToken] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const callbackParams = new URLSearchParams(window.location.search);
  const resumeExistingSession =
    callbackParams.get('resumeCurrentSession') === '1' ||
    callbackParams.get('clerkTaskComplete') === '1';
  const hasActiveCallbackSession =
    window.location.pathname === '/sso-callback' &&
    clerkSessionLoaded &&
    Boolean(clerkSession);
  const shouldProcessActiveSession = resumeExistingSession || hasActiveCallbackSession;
  const needsOrganizationChoice = pendingOrganizationChoice ||
    (shouldProcessActiveSession && clerkSession?.currentTask?.key === 'choose-organization');
  const currentSessionTaskError =
    shouldProcessActiveSession &&
    clerkSessionLoaded &&
    clerkSession?.currentTask &&
    clerkSession.currentTask.key !== 'choose-organization'
      ? `Clerk requires another step (${clerkSession.currentTask.key}) before Enzo can finish signing you in.`
      : '';

  useEffect(() => {
    if (!configured || error || busy || sessionToken || needsOrganizationChoice || currentSessionTaskError) return;
    const timeout = window.setTimeout(() => {
      const returnPath = getSocialAuthFormPath();
      sessionStorage.removeItem('enzo.clerk-auth-context');
      navigate(returnPath, { replace: true });
    }, 15_000);
    return () => window.clearTimeout(timeout);
  }, [busy, configured, currentSessionTaskError, error, navigate, needsOrganizationChoice, sessionToken]);

  const finishAuthentication = useCallback(async (token: string, code?: string) => {
    setBusy(true);
    setError('');
    try {
      const authContext = loadSocialAuthContext();
      const response = await exchangeClerkSession({
        flow: authContext.flow ?? 'login',
        organizationName: authContext.organizationName,
        role: authContext.role,
        invitationToken: authContext.invitationToken,
        sessionToken: token,
        totpCode: code,
      });
      if (response.mfaRequired) {
        setSessionToken(token);
        setError('');
        return;
      }
      sessionStorage.removeItem('enzo.clerk-auth-context');
      const newUserInRegisterFlow = authContext.flow === 'register' && response.newUser === true;
      onAuthenticated(
        newUserInRegisterFlow && !authContext.invitationToken,
        newUserInRegisterFlow,
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to connect this account to Enzo CRM.');
    } finally {
      setBusy(false);
    }
  }, [onAuthenticated]);

  useEffect(() => {
    if (!configured || !clerkSessionLoaded || !shouldProcessActiveSession || !clerkSession || exchangeInProgress.current) {
      return;
    }
    if (clerkSession.currentTask) {
      return;
    }

    exchangeInProgress.current = true;
    void clerkSession.getToken().then((token) => {
      if (!token) throw new Error('Clerk did not return a session token.');
      return finishAuthentication(token);
    }).catch((reason: unknown) => {
      exchangeInProgress.current = false;
      setError(reason instanceof Error ? reason.message : 'Unable to complete social sign-in.');
    });
  }, [clerkSession, clerkSessionLoaded, configured, finishAuthentication, shouldProcessActiveSession]);

  function handleMfaSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sessionToken) void finishAuthentication(sessionToken, totpCode);
  }

  return (
    <main className="auth-shell">
      <section className="auth-panel">
        <div className="auth-card clerk-callback-card">
          {!configured ? (
            <>
              <h2>Social sign-in is not configured.</h2>
              <p>Add the Clerk publishable key and backend settings, then try again.</p>
            </>
          ) : needsOrganizationChoice ? (
            <>
              <h2>Finish setting up your account</h2>
              <p>Choose a personal account to continue to Enzo CRM.</p>
              <TaskChooseOrganization
                redirectUrlComplete={`${window.location.origin}/sso-callback?clerkTaskComplete=1`}
              />
            </>
          ) : sessionToken ? (
            <>
              <h2>Verify your account</h2>
              <p>Enter the authenticator code for your Enzo CRM account.</p>
              <form className="auth-form" onSubmit={handleMfaSubmit}>
                <label>
                  Authenticator code
                  <span className="field-wrap">
                    <input
                      required
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={totpCode}
                      onChange={(event) => setTotpCode(event.target.value)}
                      placeholder="6-digit code"
                    />
                  </span>
                </label>
                {error && <p className="auth-error" role="alert">{error}</p>}
                <button className="auth-submit" type="submit" disabled={busy}>
                  {busy ? 'Verifying...' : 'Continue'}
                </button>
              </form>
            </>
          ) : (
            <>
              <h2>Completing secure sign-in...</h2>
              <p>Verifying your account with Clerk and Enzo CRM.</p>
              {(error || currentSessionTaskError) && <p className="auth-error" role="alert">{error || currentSessionTaskError}</p>}
              {(error || currentSessionTaskError) && <button className="clerk-callback-back" type="button" onClick={() => navigate('/login', { replace: true })}>Return to email sign-in</button>}
              {!resumeExistingSession && <HandleSSOCallback
                navigateToApp={({ session }) => {
                  if (exchangeInProgress.current) return;
                  if (!session) {
                    setError('Clerk completed the redirect without creating a session.');
                    return;
                  }
                  if (session.currentTask) {
                    const task = session.currentTask.key;
                    if (task === 'choose-organization') {
                      setPendingOrganizationChoice(true);
                      return;
                    }
                    setError(`Clerk requires another step (${task}) before Enzo can finish signing you in.`);
                    return;
                  }
                  exchangeInProgress.current = true;
                  void session.getToken().then((token) => {
                    if (!token) throw new Error('Clerk did not return a session token.');
                    return finishAuthentication(token);
                  }).catch((reason: unknown) => {
                    exchangeInProgress.current = false;
                    setError(reason instanceof Error ? reason.message : 'Unable to complete social sign-in.');
                  });
                }}
                navigateToSignIn={() => setError('Clerk could not complete sign-in. Return to the sign-in page and try again.')}
                navigateToSignUp={() => setError('Clerk needs additional profile information. Check the required fields in your Clerk settings.')}
              />}
            </>
          )}
        </div>
      </section>
    </main>
  );
}

export function ClerkSocialOptions(props: {
  configured: boolean;
  isRegister: boolean;
  organizationName: string;
  role: string;
  invitationToken?: string;
}) {
  if (!props.configured) {
    return (
      <div className="clerk-social-options">
        <div className="clerk-social-divider"><span>or continue with</span></div>
        <div className="clerk-social-buttons">
          {providers.map((provider) => (
            <button key={provider.strategy} className="clerk-social-button" type="button" disabled title="Configure Clerk to enable social sign-in">
              <ProviderMark provider={provider.label} />
              <span>{provider.label}</span>
            </button>
          ))}
        </div>
        <p className="clerk-social-setup-note">Social sign-in will be available after Clerk is configured.</p>
      </div>
    );
  }
  return <ProviderButtons {...props} />;
}
