import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PublicHeader } from './PublicHeader';
import { EnzoLogo } from './EnzoLogo';
import { CookieSettingsButton } from './CookieConsent';
import { publicLegalPages } from './publicSiteContent';

type PublicLegalPageProps = {
  authenticated: boolean;
  pathname: string;
};

export function PublicLegalPage({ authenticated, pathname }: PublicLegalPageProps) {
  const page = publicLegalPages[pathname];

  useEffect(() => {
    if (!page) return undefined;
    const previousTitle = document.title;
    document.title = `${page.title} | Enzo CRM`;
    return () => {
      document.title = previousTitle;
    };
  }, [page]);

  if (!page) return null;

  return (
    <main className="public-site public-legal-page">
      <PublicHeader authenticated={authenticated} />

      <section className="public-legal-hero">
        <div className="public-container public-legal-width">
          <p className="public-eyebrow"><span /> Legal information</p>
          <h1>{page.title}</h1>
          <p>{page.description}</p>
          <div className="public-legal-review-notice">
            <strong>Operator review required</strong>
            <span>
              The service operator’s legal identity, contact details, jurisdiction, and deployment-specific terms are not configured in this project.
              Confirm these details before using this as a final legal notice.
            </span>
          </div>
        </div>
      </section>

      <section className="public-section public-legal-body">
        <div className="public-container public-legal-width">
          <article className="public-legal-content">
            {page.sections.map(({ title, paragraphs, bullets }) => (
              <section key={title}>
                <h2>{title}</h2>
                {paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                {bullets && (
                  <ul>
                    {bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
                  </ul>
                )}
              </section>
            ))}
          </article>
        </div>
      </section>

      <footer className="public-footer">
        <div className="public-container public-legal-footer">
          <Link className="public-brand" to="/" aria-label="Enzo CRM home">
            <EnzoLogo className="public-brand-logo" />
          </Link>
          <nav aria-label="Legal navigation">
            <Link to="/privacy-policy">Privacy</Link>
            <Link to="/terms-of-service">Terms</Link>
            <Link to="/cookie-policy">Cookies</Link>
            <CookieSettingsButton />
          </nav>
          <Link className="public-legal-home-link" to="/">Back to home</Link>
        </div>
      </footer>
    </main>
  );
}
