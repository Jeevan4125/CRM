import { useEffect, useRef, useState, type FocusEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, ChevronDown, Menu, X } from 'lucide-react';
import { EnzoLogo } from './EnzoLogo';

type PublicHeaderProps = {
  authenticated: boolean;
};

type DropdownName = 'solutions' | 'resources';

export function PublicHeader({ authenticated }: PublicHeaderProps) {
  const location = useLocation();
  const navigationRef = useRef<HTMLElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<DropdownName | null>(null);

  const closeMenu = () => {
    setMobileMenuOpen(false);
    setOpenDropdown(null);
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const closeNavigationOnScroll = () => {
      setMobileMenuOpen(false);
      setOpenDropdown(null);
    };

    window.addEventListener('scroll', closeNavigationOnScroll, { passive: true });
    return () => window.removeEventListener('scroll', closeNavigationOnScroll);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!openDropdown) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !navigationRef.current?.contains(event.target)) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenDropdown(null);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openDropdown]);

  const sectionHref = (section: string) => location.pathname === '/' ? `#${section}` : `/#${section}`;

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget;
    if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
      setOpenDropdown(null);
    }
  };

  return (
    <header className="public-header">
      <div className="public-nav-shell">
        <Link className="public-brand" to="/" aria-label="Enzo CRM home" onClick={closeMenu}>
          <EnzoLogo className="public-brand-logo" />
        </Link>

        <button
          type="button"
          className="public-mobile-toggle"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          aria-controls="public-navigation"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>

        <nav
          ref={navigationRef}
          id="public-navigation"
          className={`public-navigation ${mobileMenuOpen ? 'is-open' : ''}`}
          aria-label="Main navigation"
        >
          <a href={sectionHref('home')} onClick={closeMenu}>Home</a>
          <a href={sectionHref('features')} onClick={closeMenu}>Features</a>

          <div
            className="public-nav-dropdown"
            onMouseEnter={() => setOpenDropdown('solutions')}
            onMouseLeave={() => setOpenDropdown(null)}
            onBlur={handleBlur}
          >
            <button
              type="button"
              className="public-nav-dropdown-trigger"
              aria-haspopup="menu"
              aria-expanded={openDropdown === 'solutions'}
              aria-controls="public-solutions-menu"
              onClick={() => setOpenDropdown((current) => current === 'solutions' ? null : 'solutions')}
            >
              Solutions <ChevronDown size={14} aria-hidden="true" />
            </button>
            {openDropdown === 'solutions' && (
              <div id="public-solutions-menu" className="public-dropdown-panel" role="menu">
                <Link to="/solutions/sales-teams" role="menuitem" onClick={closeMenu}>Sales teams</Link>
                <Link to="/solutions/everyday-operations" role="menuitem" onClick={closeMenu}>Everyday operations</Link>
                <Link to="/solutions/growing-teams" role="menuitem" onClick={closeMenu}>Growing teams</Link>
              </div>
            )}
          </div>

          <a href={sectionHref('modules')} onClick={closeMenu}>Modules</a>

          <div
            className="public-nav-dropdown"
            onMouseEnter={() => setOpenDropdown('resources')}
            onMouseLeave={() => setOpenDropdown(null)}
            onBlur={handleBlur}
          >
            <button
              type="button"
              className="public-nav-dropdown-trigger"
              aria-haspopup="menu"
              aria-expanded={openDropdown === 'resources'}
              aria-controls="public-resources-menu"
              onClick={() => setOpenDropdown((current) => current === 'resources' ? null : 'resources')}
            >
              Resources <ChevronDown size={14} aria-hidden="true" />
            </button>
            {openDropdown === 'resources' && (
              <div id="public-resources-menu" className="public-dropdown-panel" role="menu">
                <Link to="/resources/automation" role="menuitem" onClick={closeMenu}>Workflow automation</Link>
                <Link to="/resources/analytics" role="menuitem" onClick={closeMenu}>Analytics overview</Link>
                <Link to="/resources/faq" role="menuitem" onClick={closeMenu}>Frequently asked questions</Link>
              </div>
            )}
          </div>

          <a href={sectionHref('about')} onClick={closeMenu}>About us</a>
          <a href={sectionHref('contact')} onClick={closeMenu}>Contact</a>
          {!authenticated && (
            <div className="public-mobile-header-actions">
              <Link className="public-sign-in" to="/login" onClick={closeMenu}>Sign in</Link>
              <Link className="public-button public-button-primary" to="/register" onClick={closeMenu}>Get started</Link>
            </div>
          )}
        </nav>

        <div className="public-header-actions">
          {authenticated ? (
            <Link className="public-button public-button-primary" to="/dashboard">Open CRM <ArrowRight size={16} /></Link>
          ) : (
            <>
              <Link className="public-sign-in" to="/login">Sign in</Link>
              <Link className="public-button public-button-primary" to="/register">Get started</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
