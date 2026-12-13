import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BriefcaseBusiness,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  Layers3,
  Pause,
  Play,
  ShieldCheck,
  Target,
  Users,
  Workflow,
} from 'lucide-react';
import { AnimatedContent } from './AnimatedContent';
import { CookieSettingsButton } from './CookieConsent';
import { PublicHeader } from './PublicHeader';
import { EnzoLogo } from './EnzoLogo';
import { publicFaqs } from './publicSiteContent';
import { publicFeatures, publicModules } from './publicProductContent';
import './PublicLandingPage.css';

type PublicLandingPageProps = {
  authenticated: boolean;
};

const pipelineStages = ['New Lead', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'];
const publicHeroHeadline = 'Know what happened. Know who follows up.';

function PublicHeroHeadline() {
  const [typedText, setTypedText] = useState(() => (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? publicHeroHeadline
      : ''
  ));
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => {
      setPrefersReducedMotion(preference.matches);
      setTypedText(preference.matches ? publicHeroHeadline : '');
    };
    preference.addEventListener('change', updatePreference);
    return () => preference.removeEventListener('change', updatePreference);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) return;

    const characters = Array.from(publicHeroHeadline);
    let position = 0;
    let timeout = 0;
    const typeNextCharacter = () => {
      position += 1;
      setTypedText(characters.slice(0, position).join(''));
      if (position < characters.length) {
        timeout = window.setTimeout(typeNextCharacter, 55);
      }
    };

    timeout = window.setTimeout(typeNextCharacter, 160);
    return () => window.clearTimeout(timeout);
  }, [prefersReducedMotion]);

  return (
    <h1>
      <span className="sr-only">{publicHeroHeadline}</span>
      <span className="public-hero-typewriter" aria-hidden="true">
        <span className="public-hero-typewriter-measure">{publicHeroHeadline}</span>
        <span className="public-hero-typewriter-output">
          {Array.from(typedText).map((character, index) => (
            <span className="public-hero-typewriter-character" key={index}>{character}</span>
          ))}
        </span>
      </span>
    </h1>
  );
}

export function PublicLandingPage({ authenticated }: PublicLandingPageProps) {
  const [heroSlide, setHeroSlide] = useState<0 | 1 | 2>(0);
  const [heroRotationPaused, setHeroRotationPaused] = useState(false);

  useEffect(() => {
    if (heroRotationPaused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const interval = window.setInterval(() => {
      setHeroSlide((current) => current === 2 ? 0 : current === 0 ? 1 : 2);
    }, 7500);
    return () => window.clearInterval(interval);
  }, [heroRotationPaused]);

  return (
    <main className="public-site" id="home">
      <PublicHeader authenticated={authenticated} />

      <section className="public-hero">
        <div className="public-container public-hero-grid">
          <AnimatedContent className="public-hero-copy" trigger="mount" distance={24} duration={0.7} stagger={0.06}>
            <p className="public-eyebrow"><span /> For teams that work directly with customers</p>
            <PublicHeroHeadline />
            <p className="public-hero-description">
              Enzo keeps lead details, customer conversations, deals, and follow-ups together. When work changes hands, the context stays with it.
            </p>
            <div className="public-hero-actions">
              <Link className="public-button public-button-primary public-button-large" to={authenticated ? '/dashboard' : '/register'}>
                {authenticated ? 'Open your CRM' : 'Create an account'} <ArrowRight size={17} />
              </Link>
              <a className="public-button public-button-secondary public-button-large" href="#features">Explore features</a>
            </div>
          </AnimatedContent>
          <AnimatedContent className="public-hero-visual-reveal" trigger="mount" distance={20} duration={0.7} delay={0.1}>
            <figure className="public-hero-visual public-dashboard-hero" aria-label="Enzo CRM product imagery">
              <div className="public-hero-carousel-track">
                <div className={`public-hero-carousel-slide public-dashboard-slide ${heroSlide === 0 ? 'is-active' : ''}`} aria-hidden={heroSlide !== 0}>
                  <img
                    className="public-dashboard-laptop"
                    src="/images/nexora-dashboard-laptop.webp"
                    width="1024"
                    height="768"
                    alt="Illustrative healthcare dashboard displayed on a laptop; all visible metrics and patient details are sample content."
                    fetchPriority="high"
                    decoding="async"
                  />
                  <div className="public-dashboard-screen-window" aria-hidden="true">
                    <img src="/images/nexora-dashboard-laptop.webp" width="1024" height="768" alt="" />
                  </div>
                </div>
                <div className={`public-hero-carousel-slide public-crm-slide ${heroSlide === 1 ? 'is-active' : ''}`} aria-hidden={heroSlide !== 1}>
                  <img
                    src="/images/nexora-crm-hero.webp"
                    width="3840"
                    height="2560"
                    alt="CRM planning illustration with a laptop, charts, and customer-work notes"
                    decoding="async"
                  />
                </div>
                <div className={`public-hero-carousel-slide public-workspace-slide ${heroSlide === 2 ? 'is-active' : ''}`} aria-hidden={heroSlide !== 2}>
                  <img
                    src="/images/nexora-crm-workspace-flatlay.webp"
                    width="1535"
                    height="1024"
                    alt="CRM workspace flat lay infographic with a laptop, notebook, and customer relationship illustrations"
                    decoding="async"
                  />
                </div>
              </div>
              <figcaption>
                <span className="public-live-dot" />
                <span>
                  {heroSlide === 0
                    ? 'Illustrative dashboard · sample content'
                    : heroSlide === 1
                      ? 'CRM planning illustration'
                      : 'CRM workspace infographic'}
                </span>
                <div className="public-carousel-controls" role="group" aria-label="Hero image controls">
                  <button
                    type="button"
                    className="public-carousel-dot"
                    aria-label="Show dashboard image"
                    aria-pressed={heroSlide === 0}
                    onClick={() => setHeroSlide(0)}
                  />
                  <button
                    type="button"
                    className="public-carousel-dot"
                    aria-label="Show CRM hero image"
                    aria-pressed={heroSlide === 1}
                    onClick={() => setHeroSlide(1)}
                  />
                  <button
                    type="button"
                    className="public-carousel-dot"
                    aria-label="Show workspace infographic"
                    aria-pressed={heroSlide === 2}
                    onClick={() => setHeroSlide(2)}
                  />
                  <button
                    type="button"
                    className="public-carousel-toggle"
                    aria-label={heroRotationPaused ? 'Resume image rotation' : 'Pause image rotation'}
                    onClick={() => setHeroRotationPaused((paused) => !paused)}
                  >
                    {heroRotationPaused ? <Play size={14} /> : <Pause size={14} />}
                  </button>
                </div>
              </figcaption>
            </figure>
          </AnimatedContent>
        </div>
      </section>

      <section className="public-overview-strip" aria-label="Enzo CRM at a glance">
        <div className="public-container public-overview-grid">
          <p>Keep customer records connected</p>
          <span>Leads</span><i />
          <span>Contacts</span><i />
          <span>Deals</span><i />
          <span>Follow-ups</span>
        </div>
      </section>

      <section className="public-section public-section-features" id="features">
        <div className="public-container">
          <AnimatedContent className="public-section-heading public-section-heading-centered" stagger={0.06}>
            <p className="public-eyebrow">Built for the work behind every relationship</p>
            <h2>Everything you need to manage your business</h2>
            <p>Keep customer details, sales activity, and team responsibilities connected instead of spread across separate tools.</p>
          </AnimatedContent>
          <AnimatedContent className="public-feature-grid" distance={24} duration={0.65} stagger={0.045}>
            {publicFeatures.map(({ title, description, icon: Icon }, index) => (
              <article className="public-feature-item" key={title}>
                <span className="public-feature-index">{String(index + 1).padStart(2, '0')}</span>
                <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </AnimatedContent>
        </div>
      </section>

      <section className="public-section public-solutions-section" id="solutions">
        <AnimatedContent className="public-container public-solutions-layout" distance={28} stagger={0.09}>
          <div className="public-section-heading">
            <p className="public-eyebrow">From first conversation to next step</p>
            <h2>A practical view of the customer journey</h2>
            <p>Give the team a consistent way to capture context, decide who follows up, and keep a deal moving.</p>
            <a className="public-text-link" href="#modules">Explore the CRM modules <ArrowRight size={16} /></a>
          </div>
          <ol className="public-journey-list">
            <li><span>01</span><div><h3>Capture</h3><p>Record a new lead and the details that matter for a first conversation.</p></div><Target size={20} /></li>
            <li><span>02</span><div><h3>Connect</h3><p>Link contacts and companies so customer context is easy to find.</p></div><Users size={20} /></li>
            <li><span>03</span><div><h3>Coordinate</h3><p>Assign activities and follow-ups to the people responsible for them.</p></div><CalendarDays size={20} /></li>
            <li><span>04</span><div><h3>Review</h3><p>Use pipeline and reports to see where work stands and what needs attention.</p></div><BarChart3 size={20} /></li>
          </ol>
        </AnimatedContent>
      </section>

      <section className="public-section public-modules-section" id="modules">
        <div className="public-container">
          <div className="public-section-heading public-modules-heading">
            <div><p className="public-eyebrow">Connected workspaces</p><h2>CRM modules for everyday operations</h2></div>
            <p>Move between customer records, sales activity, and business documents without losing the context around them.</p>
          </div>
          <AnimatedContent className="public-module-grid" distance={22} duration={0.65} stagger={0.035}>
            {publicModules.map(({ title, description, icon: Icon, planned }) => (
              <article className={`public-module-item ${planned ? 'is-planned' : ''}`} key={title}>
                <span className="public-module-icon"><Icon size={19} strokeWidth={1.8} /></span>
                <div><div className="public-module-title"><h3>{title}</h3>{planned && <span>Planned</span>}</div><p>{description}</p></div>
              </article>
            ))}
          </AnimatedContent>
          <p className="public-module-note">Sales order and purchase order tracking are marked as planned because they are not currently enabled as CRM modules.</p>
        </div>
      </section>

      <section className="public-section public-automation-section" id="automation">
        <AnimatedContent className="public-container public-automation-layout" distance={28} stagger={0.09}>
          <div className="public-section-heading">
            <p className="public-eyebrow">Less repetition, clearer handoffs</p>
            <h2>Spend less time on repetitive work</h2>
            <p>Use workflow rules to help standardize routine steps while keeping people in control of customer decisions.</p>
            <ul className="public-check-list">
              <li><CheckSquare size={17} /> Automatic lead assignment</li>
              <li><CheckSquare size={17} /> Lead scoring and follow-up reminders</li>
              <li><CheckSquare size={17} /> Task creation and deal-stage workflows</li>
              <li><CheckSquare size={17} /> Email notifications and SLA tracking</li>
            </ul>
          </div>
          <div className="public-workflow-preview" aria-label="Illustrative workflow sequence">
            <div className="public-preview-heading"><span>WORKFLOW EXAMPLE</span><span>Illustrative</span></div>
            <div className="public-flow-step"><b>When</b><span>New lead is created</span><Target size={19} /></div>
            <div className="public-flow-connector" />
            <div className="public-flow-step"><b>Check</b><span>Source and lead score</span><ShieldCheck size={19} /></div>
            <div className="public-flow-connector" />
            <div className="public-flow-step"><b>Then</b><span>Assign owner and create a follow-up</span><CalendarDays size={19} /></div>
            <div className="public-flow-foot"><Workflow size={16} /> A rule can route work; a teammate stays responsible for the next conversation.</div>
          </div>
        </AnimatedContent>
      </section>

      <section className="public-section public-pipeline-section">
        <div className="public-container">
          <div className="public-section-heading public-pipeline-heading">
            <div><p className="public-eyebrow">A shared view of progress</p><h2>Track every opportunity. Close more deals.</h2></div>
            <p>Review the stages your team uses and keep the next action visible at each point in the process.</p>
          </div>
          <AnimatedContent className="public-pipeline-board" distance={22} stagger={0.08}>
            <div className="public-demo-label"><span /> Illustrative pipeline stages</div>
            <div className="public-pipeline-stages">
              {pipelineStages.map((stage, index) => (
                <div className={`public-pipeline-stage stage-${index}`} key={stage}>
                  <div className="public-stage-top"><span>{String(index + 1).padStart(2, '0')}</span><i /></div>
                  <h3>{stage}</h3>
                  <p>{index < 4 ? 'Review details and agree on the next step.' : index === 4 ? 'Record the outcome and hand off.' : 'Capture the reason and keep the record clear.'}</p>
                </div>
              ))}
            </div>
          </AnimatedContent>
        </div>
      </section>

      <section className="public-section public-analytics-section" id="analytics">
        <AnimatedContent className="public-container public-analytics-layout" distance={28} stagger={0.09}>
          <div className="public-section-heading">
            <p className="public-eyebrow">Visibility for better decisions</p>
            <h2>Turn business data into better decisions</h2>
            <p>Bring leads, active opportunities, revenue summaries, and recent activity into one dashboard view.</p>
            <p className="public-analytics-caveat">The dashboard to the right is an illustrative preview using sample figures—not live customer information.</p>
          </div>
          <div className="public-dashboard-preview">
            <div className="public-dashboard-topbar">
              <div><span className="public-dashboard-mark">N</span><strong>Workspace overview</strong></div>
              <span className="public-demo-label">Sample preview</span>
            </div>
            <div className="public-dashboard-metrics">
              <article><span>Total leads</span><strong>128</strong><small>Sample figure</small></article>
              <article><span>Active deals</span><strong>24</strong><small>Sample figure</small></article>
              <article><span>Revenue overview</span><strong>₹12.6L</strong><small>Sample figure</small></article>
              <article><span>Conversion rate</span><strong>18%</strong><small>Sample figure</small></article>
            </div>
            <div className="public-dashboard-lower">
              <div className="public-chart-panel">
                <div className="public-chart-heading"><div><strong>Monthly performance</strong><span>Illustrative sample data</span></div><BarChart3 size={17} /></div>
                <div className="public-chart-area" aria-label="Sample monthly sales performance chart">
                  <div className="public-chart-grid"><i /><i /><i /></div>
                  <div className="public-chart-bars">
                    {[38, 57, 48, 73, 62, 88, 69, 96, 78, 84, 66, 91].map((height, index) => <span key={index} style={{ height: `${height}%` }} />)}
                  </div>
                  <div className="public-chart-months"><span>Jan</span><span>Mar</span><span>May</span><span>Jul</span><span>Sep</span><span>Nov</span></div>
                </div>
              </div>
              <div className="public-activity-panel">
                <strong>Recent activities</strong>
                <p><i /> New enquiry assigned <small>Sample activity</small></p>
                <p><i /> Deal moved to proposal <small>Sample activity</small></p>
                <p><i /> Follow-up task created <small>Sample activity</small></p>
              </div>
            </div>
            <div className="public-dashboard-disclaimer">Demonstration only · figures and activity are sample data</div>
          </div>
        </AnimatedContent>
      </section>

      <section className="public-section public-team-section" id="team">
        <AnimatedContent className="public-container public-team-layout" distance={28} stagger={0.09}>
          <div className="public-section-heading">
            <p className="public-eyebrow">Shared workspace, clear boundaries</p>
            <h2>Bring your entire team together</h2>
            <p>Give each person the access they need for their work, while keeping system-level controls with the right administrators.</p>
            <a className="public-text-link" href="#faq">Learn about access and security <ArrowRight size={16} /></a>
          </div>
          <div className="public-access-table" role="table" aria-label="Role access overview">
            <div className="public-access-row public-access-header" role="row"><span role="columnheader">Role</span><span role="columnheader">Typical access</span><span role="columnheader">Visibility</span></div>
            <div className="public-access-row" role="row"><strong><ShieldCheck size={17} /> Super Admin</strong><span>System, security, and workspace configuration</span><span>System-wide</span></div>
            <div className="public-access-row" role="row"><strong><Users size={17} /> Administrator</strong><span>Workspace users and role configuration</span><span>Workspace</span></div>
            <div className="public-access-row" role="row"><strong><BriefcaseBusiness size={17} /> Manager</strong><span>Team records, assignment, and operations</span><span>Team</span></div>
            <div className="public-access-row" role="row"><strong><Target size={17} /> Employee</strong><span>Assigned records and daily activities</span><span>Assigned</span></div>
            <div className="public-access-row" role="row"><strong><Layers3 size={17} /> Custom roles</strong><span>Configurable actions and record visibility</span><span>By role</span></div>
            <p className="public-access-note">Access depends on the permissions configured for your workspace. Activity history helps teams review changes and handoffs.</p>
          </div>
        </AnimatedContent>
      </section>

      <section className="public-section public-benefits-section" id="about">
        <AnimatedContent className="public-container public-benefits-layout" distance={26} stagger={0.07}>
          <div className="public-benefits-title">
            <p className="public-eyebrow">A calmer way to work</p>
            <h2>Keep the important details in reach.</h2>
          </div>
          <AnimatedContent className="public-benefits-list" distance={20} duration={0.6} stagger={0.06}>
            <article><span>01</span><div><h3>Centralized customer information</h3><p>Find company, contact, and opportunity context without piecing it together from separate records.</p></div></article>
            <article><span>02</span><div><h3>Better team coordination</h3><p>Make record ownership, follow-up tasks, and recent activity easier to understand.</p></div></article>
            <article><span>03</span><div><h3>More organized sales activity</h3><p>Keep pipeline stages, calls, meetings, and reminders close to the customer record.</p></div></article>
            <article><span>04</span><div><h3>Improved operational visibility</h3><p>Use scoped reports and dashboards to review the work your team is authorized to see.</p></div></article>
          </AnimatedContent>
        </AnimatedContent>
      </section>

      <section className="public-section public-testimonials-section">
        <AnimatedContent className="public-container public-testimonials-layout" distance={26} stagger={0.08}>
          <div className="public-section-heading">
            <p className="public-eyebrow">Illustrative customer perspectives</p>
            <h2>What a more organized workflow can feel like</h2>
            <p>These are demonstration quotes, not verified customer testimonials.</p>
          </div>
          <AnimatedContent className="public-demo-quotes" distance={20} duration={0.6} stagger={0.08}>
            <blockquote><span>DEMONSTRATION QUOTE</span><p>“A shared customer record makes it easier to understand what has happened and what needs to happen next.”</p><footer>Illustrative perspective · Sales team member</footer></blockquote>
            <blockquote><span>DEMONSTRATION QUOTE</span><p>“Clear ownership helps our team coordinate follow-ups without losing the conversation context.”</p><footer>Illustrative perspective · Team manager</footer></blockquote>
          </AnimatedContent>
        </AnimatedContent>
      </section>

      <section className="public-section public-faq-section" id="faq">
        <AnimatedContent className="public-container public-faq-layout" distance={26} stagger={0.08}>
          <div className="public-section-heading">
            <p className="public-eyebrow">Good to know</p>
            <h2>Frequently asked questions</h2>
            <p>Quick answers about the CRM and how teams get started.</p>
          </div>
          <AnimatedContent className="public-faq-list" distance={18} duration={0.6} stagger={0.045}>
            {publicFaqs.map(({ question, answer }) => (
              <details key={question}>
                <summary>{question}<ChevronDown size={17} /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </AnimatedContent>
        </AnimatedContent>
      </section>

      <section className="public-final-cta" id="contact">
        <AnimatedContent className="public-container public-final-cta-inner" distance={24} stagger={0.08}>
          <div><p className="public-eyebrow">Start with a clearer workspace</p><h2>Ready to manage your business smarter?</h2><p>Bring customers, sales activities, and business operations together in one organized workspace.</p></div>
          <div className="public-final-actions">
            <Link className="public-button public-button-light" to={authenticated ? '/dashboard' : '/register'}>{authenticated ? 'Open CRM' : 'Get started'} <ArrowRight size={16} /></Link>
            <Link className="public-final-sign-in" to={authenticated ? '/dashboard' : '/login'}>{authenticated ? 'Continue to dashboard' : 'Sign in'}</Link>
            <small>For workspace-specific help, contact your workspace administrator.</small>
          </div>
        </AnimatedContent>
      </section>

      <footer className="public-footer">
        <div className="public-container">
          <div className="public-footer-main">
            <div className="public-footer-brand">
              <Link className="public-brand public-brand-footer" to="/">
                <EnzoLogo className="public-brand-logo" />
              </Link>
              <p>A centralized workspace for customer relationships, sales activity, and team operations.</p>
            </div>
            <div className="public-footer-column"><h3>Product</h3><a href="#features">Features</a><a href="#automation">Workflow automation</a><a href="#analytics">Reports and dashboards</a><a href="#team">Roles and access</a></div>
            <div className="public-footer-column"><h3>Modules</h3><a href="#modules">Leads and contacts</a><a href="#modules">Deals and pipeline</a><a href="#modules">Tasks and activities</a><a href="#modules">Invoices and campaigns</a></div>
            <div className="public-footer-column"><h3>Resources</h3><a href="#faq">Frequently asked questions</a><a href="#about">About Enzo CRM</a><a href="#contact">Contact</a><Link to="/login">Sign in</Link></div>
          </div>
          <div className="public-footer-legal">
            <p>© {new Date().getFullYear()} Enzo CRM. All rights reserved.</p>
            <div>
              <Link to="/privacy-policy">Privacy</Link>
              <Link to="/terms-of-service">Terms</Link>
              <Link to="/cookie-policy">Cookies</Link>
              <CookieSettingsButton />
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}
