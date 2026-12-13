import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, BarChart3, Bell, Bot, BriefcaseBusiness, CheckSquare, Sparkles, UsersRound, Waypoints } from "lucide-react";
import "./GettingStartedPage.css";

const tourSteps = [
  {
    target: "create-lead",
    area: "CREATE LEAD",
    title: "Add your first lead",
    description: "Use this button to capture a new prospect and start tracking the conversation.",
    icon: Waypoints,
  },
  {
    target: "dashboard-period",
    area: "DASHBOARD DATE FILTER",
    title: "Choose a reporting period",
    description: "Change the month and year to review your dashboard metrics for a specific period.",
    icon: BarChart3,
  },
  {
    target: "profile",
    area: "YOUR PROFILE",
    title: "Manage your account",
    description: "Open your profile to update account details and workspace preferences.",
    icon: UsersRound,
  },
  {
    target: "notifications",
    area: "NOTIFICATIONS",
    title: "Keep up with updates",
    description: "Check notifications for important activity and changes in your workspace.",
    icon: Bell,
  },
  {
    target: "assistant",
    area: "ASK ENZO",
    title: "Get help when you need it",
    description: "Ask the Enzo assistant about CRM features and published help guides.",
    icon: Bot,
  },
  {
    target: "sidebar-pipeline",
    area: "PIPELINE",
    title: "Follow deals through the pipeline",
    description: "Open Pipeline to see deals by stage and keep opportunities moving.",
    icon: BriefcaseBusiness,
  },
  {
    target: "sidebar-tasks",
    area: "TASKS",
    title: "Stay on top of follow-ups",
    description: "Use Tasks to organize the next action, assign an owner, and set a due date.",
    icon: CheckSquare,
  },
];

type TourStep = (typeof tourSteps)[number];
type TargetBounds = { top: number; left: number; width: number; height: number };
type TourPosition = { top: number; left: number; arrowOffset: number; placement: "top" | "right" | "bottom" | "left" };

type GettingStartedPageProps = {
  onComplete: () => void;
  onSidebarStepChange: (open: boolean) => void;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

export function GettingStartedPage({ onComplete, onSidebarStepChange }: GettingStartedPageProps) {
  const [started, setStarted] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetBounds, setTargetBounds] = useState<TargetBounds | null>(null);
  const [position, setPosition] = useState<TourPosition | null>(null);
  const calloutRef = useRef<HTMLElement>(null);
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const startButtonRef = useRef<HTMLButtonElement>(null);
  const step: TourStep = tourSteps[stepIndex];
  const StepIcon = step.icon;
  const isLastStep = stepIndex === tourSteps.length - 1;
  const isSidebarStep = step.target.startsWith("sidebar-");

  const finishTour = () => {
    onSidebarStepChange(false);
    onComplete();
  };

  const moveToStep = (nextIndex: number) => {
    onSidebarStepChange(tourSteps[nextIndex].target.startsWith("sidebar-"));
    setStepIndex(nextIndex);
  };

  useEffect(() => {
    if (!started) return;
    const measureTarget = () => {
      const target = document.querySelector<HTMLElement>(`[data-tour-target="${step.target}"]`);
      if (!target) return;

      const rect = target.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const bounds = {
        top: Math.round(rect.top),
        left: Math.round(rect.left),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
      setTargetBounds((current) =>
        current && current.top === bounds.top && current.left === bounds.left && current.width === bounds.width && current.height === bounds.height
          ? current
          : bounds,
      );

      const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      const viewportHeight = window.innerHeight;
      const margin = 16;
      const gap = 14;
      const calloutRect = calloutRef.current?.getBoundingClientRect();
      const calloutWidth = calloutRect?.width || Math.min(360, viewportWidth - margin * 2);
      const calloutHeight = calloutRect?.height || 220;
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      let placement: TourPosition["placement"];
      let top: number;
      let left: number;

      if (viewportWidth <= 640) {
        const roomBelow = viewportHeight - rect.bottom - gap;
        const roomAbove = rect.top - gap;
        placement = roomBelow >= calloutHeight + margin ? "bottom" : roomAbove >= calloutHeight + margin ? "top" : centerY > viewportHeight / 2 ? "top" : "bottom";
        top = placement === "bottom" ? rect.bottom + gap : rect.top - calloutHeight - gap;
        left = clamp(centerX - calloutWidth / 2, margin, viewportWidth - calloutWidth - margin);
      } else if (rect.left < viewportWidth * .38 && viewportWidth - rect.right > calloutWidth + gap + margin) {
        placement = "right";
        left = rect.right + gap;
        top = centerY - calloutHeight / 2;
      } else if (rect.left > calloutWidth + gap + margin) {
        placement = "left";
        left = rect.left - calloutWidth - gap;
        top = centerY - calloutHeight / 2;
      } else if (viewportHeight - rect.bottom > calloutHeight + gap + margin) {
        placement = "bottom";
        left = centerX - calloutWidth / 2;
        top = rect.bottom + gap;
      } else {
        placement = "top";
        left = centerX - calloutWidth / 2;
        top = rect.top - calloutHeight - gap;
      }

      const boundedLeft = clamp(left, margin, viewportWidth - calloutWidth - margin);
      const boundedTop = clamp(top, margin, viewportHeight - calloutHeight - margin);
      const arrowOffset = placement === "left" || placement === "right"
        ? clamp(centerY - boundedTop, 24, calloutHeight - 24)
        : clamp(centerX - boundedLeft, 24, calloutWidth - 24);
      const nextPosition = { placement, left: Math.round(boundedLeft), top: Math.round(boundedTop), arrowOffset: Math.round(arrowOffset) };
      setPosition((current) =>
        current && current.placement === nextPosition.placement && current.left === nextPosition.left && current.top === nextPosition.top && current.arrowOffset === nextPosition.arrowOffset
          ? current
          : nextPosition,
      );
    };

    const timer = window.setTimeout(() => {
      const target = document.querySelector<HTMLElement>(`[data-tour-target="${step.target}"]`);
      target?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "auto" });
      window.requestAnimationFrame(measureTarget);
    }, isSidebarStep ? 260 : 40);

    window.addEventListener("resize", measureTarget);
    window.addEventListener("scroll", measureTarget, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", measureTarget);
      window.removeEventListener("scroll", measureTarget, true);
    };
  }, [isSidebarStep, started, step.target]);

  useEffect(() => {
    if (started) nextButtonRef.current?.focus({ preventScroll: true });
    else startButtonRef.current?.focus({ preventScroll: true });
  }, [started, stepIndex]);

  const calloutStyle: CSSProperties = position
    ? { top: position.top, left: position.left, transform: "none" }
    : {};

  if (!started) {
    return (
      <div className="crm-tour-overlay">
        <div className="crm-tour-intro-backdrop" aria-hidden="true" />
        <section
          className="crm-tour-intro"
          role="dialog"
          aria-modal="true"
          aria-labelledby="crm-tour-intro-title"
          aria-describedby="crm-tour-intro-description"
        >
          <div className="crm-tour-step-meta">
            <span>YOUR WORKSPACE IS READY</span>
            <span>Optional · 2 min</span>
          </div>
          <div className="crm-tour-intro-heading">
            <div className="crm-tour-icon" aria-hidden="true"><Sparkles size={18} /></div>
            <div>
              <h2 id="crm-tour-intro-title">Welcome to your Enzo home</h2>
              <p id="crm-tour-intro-description">
                Take a quick tour to see how Enzo helps you keep customer work moving. You can skip it and explore on your own at any time.
              </p>
            </div>
          </div>
          <div className="crm-tour-intro-highlights">
            <article>
              <UsersRound size={17} aria-hidden="true" />
              <div><h3>Capture leads</h3><p>Keep prospects and next steps organized.</p></div>
            </article>
            <article>
              <BarChart3 size={17} aria-hidden="true" />
              <div><h3>See your pipeline</h3><p>Understand progress and what needs attention.</p></div>
            </article>
            <article>
              <CheckSquare size={17} aria-hidden="true" />
              <div><h3>Stay on top of work</h3><p>Manage follow-ups, tasks, and updates.</p></div>
            </article>
          </div>
          <footer className="crm-tour-intro-actions">
            <button type="button" className="crm-tour-skip" onClick={finishTour}>Explore on my own</button>
            <button ref={startButtonRef} type="button" className="crm-tour-next" onClick={() => setStarted(true)}>
              Take the home tour <ArrowRight size={14} aria-hidden="true" />
            </button>
          </footer>
        </section>
      </div>
    );
  }

  return (
    <div className="crm-tour-overlay">
      <div className="crm-tour-backdrop" aria-hidden="true" />
      {targetBounds && (
        <div
          className="crm-tour-spotlight"
          aria-hidden="true"
          style={{
            top: targetBounds.top - 6,
            left: targetBounds.left - 6,
            width: targetBounds.width + 12,
            height: targetBounds.height + 12,
          }}
        />
      )}
      <section
        ref={calloutRef}
        className={`crm-tour-callout ${position ? `is-${position.placement}` : ""}`}
        style={calloutStyle}
        role="dialog"
        aria-modal="true"
        aria-labelledby="crm-tour-title"
        aria-describedby="crm-tour-description"
      >
        {position && (
          <span
            className="crm-tour-arrow"
            aria-hidden="true"
            style={position.placement === "left" || position.placement === "right" ? { top: position.arrowOffset } : { left: position.arrowOffset }}
          />
        )}
        <div className="crm-tour-step-meta">
          <span>{step.area}</span>
          <span>Step {stepIndex + 1} of {tourSteps.length}</span>
        </div>
        <div className="crm-tour-progress" aria-hidden="true">
          <span style={{ width: `${((stepIndex + 1) / tourSteps.length) * 100}%` }} />
        </div>
        <div className="crm-tour-message">
          <div className="crm-tour-icon" aria-hidden="true">
            <StepIcon size={17} />
          </div>
          <h2 id="crm-tour-title">{step.title}</h2>
          <p id="crm-tour-description">{step.description}</p>
        </div>
        <footer className="crm-tour-actions">
          <button type="button" className="crm-tour-skip" onClick={finishTour}>
            Skip
          </button>
          <div className="crm-tour-navigation">
            <button
              type="button"
              className="crm-tour-back"
              disabled={stepIndex === 0}
              onClick={() => moveToStep(Math.max(0, stepIndex - 1))}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              Back
            </button>
            <button
              ref={nextButtonRef}
              type="button"
              className="crm-tour-next"
              onClick={() => isLastStep ? finishTour() : moveToStep(stepIndex + 1)}
            >
              {isLastStep ? "Finish" : "Next"}
              {isLastStep ? <CheckSquare size={14} aria-hidden="true" /> : <ArrowRight size={14} aria-hidden="true" />}
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
