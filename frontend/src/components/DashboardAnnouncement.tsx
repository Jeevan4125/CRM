import { ArrowUpRight, Sparkles, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import './DashboardAnnouncement.css';

const ANNOUNCEMENT_ID = 'duplicate-image-resolution-september-2026';
const RELEASE_NOTES_PATH = '/resources/duplicate-image-resolution';

function getAnnouncementStorageKey(accountId: string) {
  return `enzo.announcement.${ANNOUNCEMENT_ID}.${encodeURIComponent(accountId.toLowerCase())}`;
}

function getInitialVisibility(storageKey: string) {
  try {
    if (window.localStorage.getItem(storageKey)) return false;
    window.localStorage.setItem(storageKey, 'shown');
    return true;
  } catch (error) {
    console.error('Unable to initialize product announcement preferences.', error);
    return true;
  }
}

export function DashboardAnnouncement({ accountId }: { accountId: string }) {
  const storageKey = getAnnouncementStorageKey(accountId);
  const [visible, setVisible] = useState(() => getInitialVisibility(storageKey));

  function dismissAnnouncement() {
    setVisible(false);
    try {
      window.localStorage.setItem(storageKey, 'dismissed');
    } catch (error) {
      console.error('Unable to save product announcement preferences.', error);
    }
  }

  if (!visible) return null;

  return (
    <aside className="dashboard-announcement" aria-labelledby="dashboard-announcement-title" aria-label="Product announcement">
      <button
        className="dashboard-announcement__close"
        type="button"
        aria-label="Close announcement"
        onClick={dismissAnnouncement}
      >
        <X size={17} />
      </button>
      <div className="dashboard-announcement__art" aria-hidden="true">
        <svg viewBox="0 0 400 150" role="img">
          <defs>
            <linearGradient id="announcement-art-background" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#e9f6f1" />
              <stop offset="1" stopColor="#d6eae4" />
            </linearGradient>
            <linearGradient id="announcement-photo-background" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0" stopColor="#c8e8dc" />
              <stop offset="1" stopColor="#83b9a7" />
            </linearGradient>
          </defs>
          <rect width="400" height="150" rx="16" fill="url(#announcement-art-background)" />
          <circle cx="337" cy="21" r="52" fill="#fff" opacity=".34" />
          <circle cx="26" cy="139" r="47" fill="#fff" opacity=".24" />
          <g transform="rotate(-7 132 80)">
            <rect x="51" y="35" width="147" height="88" rx="12" fill="#fff" opacity=".78" />
            <rect x="63" y="47" width="50" height="55" rx="8" fill="url(#announcement-photo-background)" />
            <circle cx="88" cy="65" r="9" fill="#f3d9b8" />
            <path d="M68 96 81 81l9 8 8-11 11 18Z" fill="#5a9a83" />
            <rect x="122" y="53" width="60" height="7" rx="3.5" fill="#c6d6d0" />
            <rect x="122" y="67" width="48" height="6" rx="3" fill="#dce6e2" />
            <rect x="122" y="82" width="42" height="17" rx="8.5" fill="#eaf5f1" />
            <circle cx="132" cy="90.5" r="3" fill="#388272" />
            <rect x="139" y="88" width="18" height="5" rx="2.5" fill="#71a899" />
          </g>
          <path d="M203 78h34m-10-10 10 10-10 10" fill="none" stroke="#438a79" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <g transform="rotate(5 291 79)">
            <rect x="226" y="32" width="139" height="91" rx="13" fill="#fff" />
            <rect x="238" y="44" width="50" height="55" rx="8" fill="url(#announcement-photo-background)" />
            <circle cx="263" cy="62" r="9" fill="#f3d9b8" />
            <path d="m243 94 13-15 9 8 8-11 11 18Z" fill="#5a9a83" />
            <rect x="297" y="50" width="54" height="7" rx="3.5" fill="#c6d6d0" />
            <rect x="297" y="64" width="42" height="6" rx="3" fill="#dce6e2" />
            <rect x="297" y="79" width="49" height="18" rx="9" fill="#e4f4ee" />
            <path d="m307 88 4 4 8-9" fill="none" stroke="#388272" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="321" y="85" width="17" height="5" rx="2.5" fill="#71a899" />
          </g>
          <circle cx="362" cy="127" r="4" fill="#66a591" />
          <circle cx="376" cy="112" r="2.5" fill="#8bbdad" />
        </svg>
        <span className="dashboard-announcement__art-badge"><Sparkles size={13} /> Image match found</span>
      </div>

      <div className="dashboard-announcement__content">
        <div className="dashboard-announcement__meta">
          <span>ARTIFICIAL INTELLIGENCE · ZIA</span>
          <time dateTime="2026-09">SEP 2026</time>
        </div>
        <h2 id="dashboard-announcement-title">Resolve duplicate images directly within the record</h2>
        <p>
          Image-based duplicate detection now lets you act on detected records. Merge two duplicates into one master
          record, or mark a record as unique to keep it and remove it from future duplicate flags.
        </p>
        <div className="dashboard-announcement__footer">
          <span>Professional onwards <i aria-hidden="true">·</i> All DCs</span>
          <Link to={RELEASE_NOTES_PATH}>
            Read more <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    </aside>
  );
}
