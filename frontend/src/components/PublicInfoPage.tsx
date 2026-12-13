import { ArrowRight, ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AnimatedContent } from './AnimatedContent';
import { CookieSettingsButton } from './CookieConsent';
import { PublicHeader } from './PublicHeader';
import { EnzoLogo } from './EnzoLogo';
import { publicFaqs, publicInfoPages } from './publicSiteContent';

type PublicInfoPageProps = {
  authenticated: boolean;
  pathname: string;
};

export function PublicInfoPage({ authenticated, pathname }: PublicInfoPageProps) {
  const page = publicInfoPages[pathname];
  const isSalesTeamsPage = pathname === '/solutions/sales-teams';
  const isEverydayOperationsPage = pathname === '/solutions/everyday-operations';
  const isGrowingTeamsPage = pathname === '/solutions/growing-teams';
  const isAutomationGuidePage = pathname === '/resources/automation';
  const isAnalyticsPage = pathname === '/resources/analytics';
  const isDuplicateImageResolutionPage = pathname === '/resources/duplicate-image-resolution';
  const isFaqPage = pathname === '/resources/faq';

  if (!page) return null;

  return (
    <main className="public-site public-info-page">
      <PublicHeader authenticated={authenticated} />

      <section className={`public-info-hero ${isSalesTeamsPage ? 'public-info-hero-sales' : ''} ${isEverydayOperationsPage ? 'public-info-hero-operations' : ''} ${isGrowingTeamsPage ? 'public-info-hero-growing-teams' : ''} ${isAutomationGuidePage ? 'public-info-hero-automation-guide' : ''} ${isAnalyticsPage ? 'public-info-hero-analytics' : ''} ${isDuplicateImageResolutionPage ? 'public-info-hero-duplicate-image' : ''} ${isFaqPage ? 'public-info-hero-faq' : ''}`}>
        <div className={`public-container ${isSalesTeamsPage ? 'public-info-hero-grid' : ''}`}>
          <AnimatedContent className="public-info-hero-copy" trigger="mount" distance={20} duration={0.65}>
            <p className="public-eyebrow"><span /> {page.category}</p>
            <h1>{page.title}</h1>
            <p className="public-info-description">{page.description}</p>
            <div className="public-hero-actions">
              <Link className="public-button public-button-primary public-button-large" to={authenticated ? '/dashboard' : '/register'}>
                {authenticated ? 'Open your CRM' : 'Get started'} <ArrowRight size={17} />
              </Link>
              <Link className="public-button public-button-secondary public-button-large" to="/">
                Back to home
              </Link>
            </div>
          </AnimatedContent>
        </div>
      </section>

      <section className="public-section public-info-content">
        <div className="public-container">
          <div className="public-info-summary">
            <p className="public-section-kicker">Enzo CRM</p>
            <h2>{page.summary}</h2>
          </div>

          {page.showFaqs ? (
            <div className="public-faq-list public-info-faq-list">
              {publicFaqs.map(({ question, answer }) => (
                <details key={question}>
                  <summary>{question}<ChevronDown size={17} /></summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          ) : (
            <div className="public-info-grid">
              {page.points.map((point, index) => (
                <AnimatedContent key={point.title} distance={16} delay={index * 0.035} duration={0.5}>
                  <article className="public-info-point">
                    <span className="public-info-point-number">{String(index + 1).padStart(2, '0')}</span>
                    <h3>{point.title}</h3>
                    <p>{point.description}</p>
                  </article>
                </AnimatedContent>
              ))}
            </div>
          )}

          <div className="public-info-note">
            <p>What you can view and do depends on your workspace role and configured permissions.</p>
            {page.showFaqs ? (
              <Link to="/#features">Explore CRM features <ArrowRight size={15} /></Link>
            ) : (
              <Link to="/resources/faq">Read frequently asked questions <ArrowRight size={15} /></Link>
            )}
          </div>
        </div>
      </section>

      <footer className="public-footer">
        <div className="public-container public-info-footer-inner">
          <Link className="public-brand" to="/" aria-label="Enzo CRM home">
            <EnzoLogo className="public-brand-logo" />
          </Link>
          <p>Customer records, sales activity, and team work in one organized workspace.</p>
          <div className="public-info-footer-links">
            <Link to="/">Home</Link>
            <Link to="/resources/faq">FAQs</Link>
            <Link to="/login">Sign in</Link>
            <Link to="/privacy-policy">Privacy</Link>
            <Link to="/terms-of-service">Terms</Link>
            <Link to="/cookie-policy">Cookies</Link>
            <CookieSettingsButton />
          </div>
          <span className="public-info-copyright">© {new Date().getFullYear()} Enzo CRM</span>
        </div>
      </footer>
    </main>
  );
}
