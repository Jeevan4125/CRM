import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, BadgeCheck, Check, Sparkles } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useState } from 'react';
import {
  fetchSubscriptionStatus,
  selectSubscriptionPlan,
  type SubscriptionStatus,
} from '../lib/crmApi';
import './UpgradePlanPage.css';

type PlanCode = SubscriptionStatus['currentPlan'];

const plans: Array<{
  code: PlanCode;
  name: string;
  price: number;
  summary: string;
  features: string[];
}> = [
  {
    code: 'FREE',
    name: 'Free',
    price: 0,
    summary: 'CRM essentials for getting organized.',
    features: [
      'Leads, contacts, companies, and deals',
      'Tasks, calls, and calendar activities',
      'Sales pipeline and dashboard overview',
    ],
  },
  {
    code: 'STARTER',
    name: 'Starter',
    price: 99,
    summary: 'A shared workspace for a growing team.',
    features: [
      'Everything in Free',
      'Workspace members, roles, and invitations',
      'Record imports and CRM reports',
      'Email templates and activity history',
    ],
  },
  {
    code: 'PROFESSIONAL',
    name: 'Professional',
    price: 1999,
    summary: 'More structure for teams scaling their CRM workflows.',
    features: [
      'Everything in Starter',
      'Workflow automation and follow-up tools',
      'Sales analytics and reporting',
      'AI assistant and configurable communication integrations',
    ],
  },
];

function priceText(price: number) {
  return `₹${price.toLocaleString('en-IN')}`;
}

function PlanAction({
  planCode,
  status,
  disabled,
  onSelect,
}: {
  planCode: PlanCode;
  status?: SubscriptionStatus;
  disabled: boolean;
  onSelect: (planCode: PlanCode) => void;
}) {
  const isCurrent = status?.currentPlan === planCode && !status.pendingPlan;
  const isPending = status?.pendingPlan === planCode;
  const label = isCurrent
    ? 'Current plan'
    : isPending
      ? 'Upgrade request pending'
      : planCode === 'FREE'
        ? 'Activate Free plan'
        : 'Request upgrade';

  return (
    <button
      className="button-primary upgrade-plan-action"
      type="button"
      disabled={disabled || isCurrent || isPending}
      onClick={() => onSelect(planCode)}
    >
      {isCurrent ? <Check size={16} /> : <ArrowRight size={16} />}
      {label}
    </button>
  );
}

export function UpgradePlanPage() {
  const { planCode } = useParams();
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState('');
  const subscription = useQuery({
    queryKey: ['subscription-status'],
    queryFn: fetchSubscriptionStatus,
  });
  const selectPlan = useMutation({
    mutationFn: selectSubscriptionPlan,
    onSuccess: (status, selectedCode) => {
      queryClient.setQueryData(['subscription-status'], status);
      setNotice(selectedCode === 'FREE'
        ? 'Your Free plan is active.'
        : `${plans.find((plan) => plan.code === selectedCode)?.name ?? 'Plan'} upgrade request saved. No payment has been taken.`);
    },
  });

  const selectedPlan = plans.find((plan) => plan.code.toLowerCase() === planCode?.toLowerCase());
  const selectPlanCode = (code: PlanCode) => {
    setNotice('');
    selectPlan.mutate(code);
  };
  const errorMessage = selectPlan.error instanceof Error
    ? selectPlan.error.message
    : subscription.error instanceof Error
      ? subscription.error.message
      : '';

  return (
    <main className="upgrade-plan-page">
      <header className="upgrade-plan-header">
        <Link className="upgrade-plan-back" to={selectedPlan ? '/pricing' : '/settings/profile'}>
          <ArrowLeft size={16} /> {selectedPlan ? 'All plans' : 'Back to profile'}
        </Link>
        <p className="upgrade-plan-eyebrow"><Sparkles size={14} /> ENZO CRM PLANS</p>
        <h1>{selectedPlan ? `${selectedPlan.name} plan` : 'Choose the right plan for your CRM'}</h1>
        <p>Simple INR pricing per user, billed monthly. Start with the essentials and choose more support as your team grows.</p>
      </header>

      {subscription.isLoading && <p className="upgrade-plan-message" role="status">Loading your current plan...</p>}
      {notice && <p className="upgrade-plan-message is-success" role="status"><Check size={16} />{notice}</p>}
      {errorMessage && <p className="upgrade-plan-message is-error" role="alert">{errorMessage}</p>}

      {selectedPlan ? (
        <section className="upgrade-plan-detail">
          <div className="upgrade-plan-detail-card">
            <div className="upgrade-plan-detail-heading">
              <span className="upgrade-plan-icon"><BadgeCheck size={20} /></span>
              <div>
                <p className="upgrade-plan-eyebrow">PLAN DETAILS</p>
                <h2>{selectedPlan.name}</h2>
                <p>{selectedPlan.summary}</p>
              </div>
              <strong className="upgrade-plan-price">
                {priceText(selectedPlan.price)}
                <small>{selectedPlan.price === 0 ? ' forever' : ' / user / month'}</small>
              </strong>
            </div>
            <h3>Included CRM tools</h3>
            <ul className="upgrade-plan-feature-list">
              {selectedPlan.features.map((feature) => <li key={feature}><Check size={16} />{feature}</li>)}
            </ul>
            <PlanAction
              planCode={selectedPlan.code}
              status={subscription.data}
              disabled={subscription.isLoading || subscription.isError || selectPlan.isPending}
              onSelect={selectPlanCode}
            />
          </div>
        </section>
      ) : planCode ? (
        <section className="upgrade-plan-detail">
          <div className="upgrade-plan-detail-card">
            <h2>Plan not found</h2>
            <p>Choose one of the available Enzo CRM plans.</p>
            <Link className="button-primary upgrade-plan-action" to="/pricing">View plans <ArrowRight size={16} /></Link>
          </div>
        </section>
      ) : (
        <>
          <section className="upgrade-plan-grid" aria-label="Available subscription plans">
            {plans.map((plan) => (
              <article className={`upgrade-plan-card ${plan.code === 'PROFESSIONAL' ? 'is-featured' : ''}`} key={plan.code}>
                {plan.code === 'PROFESSIONAL' && <span className="upgrade-plan-popular">Recommended</span>}
                {subscription.data?.currentPlan === plan.code && !subscription.data.pendingPlan && (
                  <span className="upgrade-plan-current">Current plan</span>
                )}
                <p className="upgrade-plan-card-name">{plan.name}</p>
                <h2>{priceText(plan.price)}<small>{plan.price === 0 ? ' forever' : ' / user / month'}</small></h2>
                <p className="upgrade-plan-card-summary">{plan.summary}</p>
                <ul className="upgrade-plan-feature-list">
                  {plan.features.map((feature) => <li key={feature}><Check size={15} />{feature}</li>)}
                </ul>
                <Link className="upgrade-plan-details-link" to={`/pricing/${plan.code.toLowerCase()}`}>
                  View plan details <ArrowRight size={15} />
                </Link>
              </article>
            ))}
          </section>
          <p className="upgrade-plan-disclaimer">
            Paid plan selections are upgrade requests. No payment is taken here, and paid access changes only after the request is confirmed.
          </p>
        </>
      )}
    </main>
  );
}
