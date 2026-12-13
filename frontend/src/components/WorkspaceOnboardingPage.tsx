import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Building2,
  Check,
  Clock3,
  Coins,
  Globe2,
  LoaderCircle,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { Navigate } from "react-router-dom";
import {
  completeWorkspaceOnboarding,
  fetchWorkspaceOnboarding,
  type WorkspaceOnboarding,
  type UserProfile,
} from "../lib/crmApi";
import { getDisplayName } from "../lib/displayName";
import { EnzoLogo } from "./EnzoLogo";

type OnboardingForm = {
  companyName: string;
  employeeCount: string;
  timeZone: string;
  language: string;
  currencyLocale: string;
};

type WorkspaceOnboardingPageProps = {
  profile?: UserProfile;
  profileLoading: boolean;
  profileError: string;
  onProfileRetry: () => void;
  onComplete: () => void;
};

const employeeCounts = ["1-10", "11-50", "51-200", "201-500", "501+"];
const timeZones = [
  ["Asia/Kolkata", "(GMT+05:30) India Standard Time"],
  ["America/New_York", "(GMT-05:00) Eastern Time"],
  ["America/Los_Angeles", "(GMT-08:00) Pacific Time"],
  ["Europe/London", "(GMT+00:00) United Kingdom"],
  ["Europe/Berlin", "(GMT+01:00) Central European Time"],
  ["Asia/Dubai", "(GMT+04:00) Gulf Standard Time"],
  ["Asia/Singapore", "(GMT+08:00) Singapore Standard Time"],
  ["Asia/Tokyo", "(GMT+09:00) Japan Standard Time"],
  ["UTC", "(GMT+00:00) Coordinated Universal Time"],
];
const languages = [
  ["en-US", "English (United States)"],
  ["en-IN", "English (India)"],
  ["ta-IN", "Tamil (India)"],
  ["hi-IN", "Hindi (India)"],
];
const currencyLocales = [
  ["en-IN", "India (INR)"],
  ["en-US", "United States (USD)"],
  ["en-GB", "United Kingdom (GBP)"],
  ["de-DE", "Germany (EUR)"],
  ["ja-JP", "Japan (JPY)"],
];

export function WorkspaceOnboardingPage({
  profile,
  profileLoading,
  profileError,
  onProfileRetry,
  onComplete,
}: WorkspaceOnboardingPageProps) {
  const setup = useQuery({
    queryKey: ["workspace-onboarding"],
    queryFn: fetchWorkspaceOnboarding,
  });
  const [completionInProgress, setCompletionInProgress] = useState(false);

  if (setup.data?.onboardingCompleted && !completionInProgress) return <Navigate to="/dashboard" replace />;

  if (profileLoading || setup.isLoading) {
    return (
      <main className="onboarding-state">
        <LoaderCircle className="animate-spin" size={24} />
        <span>Preparing your workspace...</span>
      </main>
    );
  }

  const loadError = profileError || (setup.error instanceof Error ? setup.error.message : "");
  if (loadError || !profile || !setup.data) {
    return (
      <main className="onboarding-state onboarding-state-error">
        <p>{loadError || "Your profile could not be loaded."}</p>
        <button
          type="button"
          onClick={() => {
            if (profileError || !profile) onProfileRetry();
            else void setup.refetch();
          }}
        >
          Try again
        </button>
      </main>
    );
  }

  return (
    <WorkspaceOnboardingForm
      profile={profile}
      setup={setup.data}
      onComplete={onComplete}
      onCompletionStateChange={setCompletionInProgress}
    />
  );
}

function WorkspaceOnboardingForm({
  profile,
  setup,
  onComplete,
  onCompletionStateChange,
}: {
  profile: UserProfile;
  setup: WorkspaceOnboarding;
  onComplete: () => void;
  onCompletionStateChange: (inProgress: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const setupStartedAt = useRef<number | null>(null);
  const [setupStep, setSetupStep] = useState(0);
  const [form, setForm] = useState<OnboardingForm>(() => ({
    companyName: setup.companyName || profile.organizationName || "",
    employeeCount: setup.employeeCount || "1-10",
    timeZone: setup.timeZone || "Asia/Kolkata",
    language: setup.language || "en-US",
    currencyLocale: setup.currencyLocale || "en-IN",
  }));
  const completion = useMutation({
    mutationFn: completeWorkspaceOnboarding,
    onError: () => onCompletionStateChange(false),
    onSuccess: async (savedSetup) => {
      queryClient.setQueryData(["workspace-onboarding"], savedSetup);
      await queryClient.invalidateQueries({ queryKey: ["auth-profile"] });
      const elapsed = Date.now() - (setupStartedAt.current ?? Date.now());
      await new Promise<void>((resolve) => window.setTimeout(resolve, Math.max(0, 1600 - elapsed)));
      onComplete();
    },
  });
  useEffect(() => {
    if (!completion.isPending) return;
    const timers = [
      window.setTimeout(() => setSetupStep(1), 450),
      window.setTimeout(() => setSetupStep(2), 900),
      window.setTimeout(() => setSetupStep(3), 1350),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [completion.isPending]);
  const greetingName = getDisplayName(profile.firstName, profile.lastName) || profile.email;
  const updateField = <K extends keyof OnboardingForm>(field: K, value: OnboardingForm[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
    completion.reset();
  };
  const errorMessage = completion.error instanceof Error ? completion.error.message : "";

  if (completion.isPending) return <WorkspaceSetupProgress step={setupStep} />;

  return (
    <main className="onboarding-screen">
      <section className="onboarding-card">
        <aside className="onboarding-welcome">
          <div className="onboarding-brand" aria-label="Enzo CRM">
            <EnzoLogo className="onboarding-logo" />
          </div>

          <div className="onboarding-welcome-copy">
            <p className="onboarding-greeting">Hi {greetingName} <span aria-hidden="true">👋</span></p>
            <h1>Welcome to Enzo CRM.</h1>
            <p>Let’s get your workspace ready to build stronger customer relationships.</p>
          </div>

          <div className="onboarding-illustration" aria-hidden="true">
            <img src="/images/adaptive-dashboard-workflow-illustration.png" alt="" />
            <div className="onboarding-illustration-caption">Your people. Your pipeline. One clear view.</div>
          </div>

          <div className="onboarding-welcome-footer">
            <span className="onboarding-status-dot" />
            A better way to grow, together
          </div>
        </aside>

        <section className="onboarding-setup">
          <div className="onboarding-mobile-brand">
            <EnzoLogo className="onboarding-logo" />
          </div>
          <header className="onboarding-setup-header">
            <span className="onboarding-step-label"><Sparkles size={15} /> WORKSPACE SETUP</span>
            <h2>Let’s get to know your business</h2>
            <p>A few details help us tailor Enzo to the way your team works.</p>
          </header>

          <form
            className="onboarding-form"
            onSubmit={(event) => {
              event.preventDefault();
              setupStartedAt.current = Date.now();
              setSetupStep(0);
              onCompletionStateChange(true);
              completion.mutate(form);
            }}
          >
            <div className="onboarding-field">
              <label htmlFor="onboarding-company">Company name <span aria-hidden="true">*</span></label>
              <div className="onboarding-input-wrap">
                <Building2 size={17} aria-hidden="true" />
                <input
                  id="onboarding-company"
                  autoComplete="organization"
                  maxLength={120}
                  required
                  value={form.companyName}
                  onChange={(event) => updateField("companyName", event.target.value)}
                  placeholder="Your company name"
                />
              </div>
            </div>

            <div className="onboarding-form-row">
              <div className="onboarding-field">
                <label htmlFor="onboarding-employees">Number of employees <span aria-hidden="true">*</span></label>
                <div className="onboarding-input-wrap">
                  <UsersRound size={17} aria-hidden="true" />
                  <select
                    id="onboarding-employees"
                    required
                    value={form.employeeCount}
                    onChange={(event) => updateField("employeeCount", event.target.value)}
                  >
                    {employeeCounts.map((count) => <option key={count} value={count}>{count} employees</option>)}
                  </select>
                </div>
              </div>
              <div className="onboarding-field">
                <label htmlFor="onboarding-timezone">Time zone <span aria-hidden="true">*</span></label>
                <div className="onboarding-input-wrap">
                  <Clock3 size={17} aria-hidden="true" />
                  <select
                    id="onboarding-timezone"
                    required
                    value={form.timeZone}
                    onChange={(event) => updateField("timeZone", event.target.value)}
                  >
                    {timeZones.map(([zone, label]) => <option key={zone} value={zone}>{label}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div className="onboarding-form-row">
              <div className="onboarding-field">
                <label htmlFor="onboarding-language">Language <span aria-hidden="true">*</span></label>
                <div className="onboarding-input-wrap">
                  <Globe2 size={17} aria-hidden="true" />
                  <select
                    id="onboarding-language"
                    required
                    value={form.language}
                    onChange={(event) => updateField("language", event.target.value)}
                  >
                    {languages.map(([locale, label]) => <option key={locale} value={locale}>{label}</option>)}
                  </select>
                </div>
              </div>
              <div className="onboarding-field">
                <label htmlFor="onboarding-currency">Currency locale <span aria-hidden="true">*</span></label>
                <div className="onboarding-input-wrap">
                  <Coins size={17} aria-hidden="true" />
                  <select
                    id="onboarding-currency"
                    required
                    value={form.currencyLocale}
                    onChange={(event) => updateField("currencyLocale", event.target.value)}
                  >
                    {currencyLocales.map(([locale, label]) => <option key={locale} value={locale}>{label}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {errorMessage && <p className="onboarding-error" role="alert">{errorMessage}</p>}

            <button className="onboarding-submit" type="submit" disabled={completion.isPending}>
              {completion.isPending ? (
                <><LoaderCircle className="animate-spin" size={18} /> Setting up your workspace...</>
              ) : (
                <>Get Started <ArrowRight size={18} /></>
              )}
            </button>
            <p className="onboarding-privacy-note">Your workspace details will be saved to your Enzo account.</p>
          </form>
        </section>
      </section>
    </main>
  );
}

const workspaceSetupSteps = [
  "Saving your workspace details",
  "Preparing your CRM",
  "Getting your dashboard ready",
];

function WorkspaceSetupProgress({ step }: { step: number }) {
  return (
    <main className="workspace-setup-screen" role="status" aria-live="polite">
      <section className="workspace-setup-card">
        <EnzoLogo className="workspace-setup-logo" />
        <div className="workspace-setup-icon" aria-hidden="true">
          <LoaderCircle className="animate-spin" size={25} />
        </div>
        <p className="workspace-setup-label"><Sparkles size={14} /> WORKSPACE SETUP</p>
        <h1>Setting up your CRM</h1>
        <p className="workspace-setup-copy">We’re getting your workspace ready. This will only take a moment.</p>
        <div className="workspace-setup-steps">
          {workspaceSetupSteps.map((label, index) => (
            <div className={`workspace-setup-step ${index < step ? "is-complete" : index === step ? "is-active" : ""}`} key={label}>
              <span className="workspace-setup-step-icon">
                {index < step ? <Check size={14} /> : index === step ? <LoaderCircle className="animate-spin" size={14} /> : null}
              </span>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
