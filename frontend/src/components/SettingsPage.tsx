import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, BarChart3, Bell, Blocks, Camera, Check, ChevronRight, Database, FileText, KeyRound, LogOut, Mail, Package, Palette, Plug, Save, Settings, ShieldCheck, Smartphone, Trash2, UserRound, UsersRound, Workflow, type LucideIcon } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { deleteProfilePhoto, fetchProfile, fetchProfilePhoto, updateProfile, updateProfilePhoto } from '../lib/crmApi';
import './SettingsPage.css';

type SettingsTab = 'profile' | 'workspace' | 'notifications' | 'security' | 'appearance' | 'crm';

type SettingsShortcut = {
  title: string;
  description: string;
  icon: LucideIcon;
  tab?: SettingsTab;
  href?: string;
  planned?: boolean;
};

const settingsGroups: Array<{ title: string; items: SettingsShortcut[] }> = [
  {
    title: 'Organization & access',
    items: [
      { title: 'Workspace', description: 'Update your organization name and workspace details.', icon: UsersRound, tab: 'workspace' },
      { title: 'Team & invitations', description: 'Invite people and manage workspace membership.', icon: UsersRound, href: '/enhancements?tab=workspace' },
      { title: 'Roles & permissions', description: 'Control team roles, data visibility, and permissions.', icon: ShieldCheck, href: '/enhancements?tab=roles' },
      { title: 'Security & sign-in', description: 'Change passwords, set up MFA, and review sessions.', icon: ShieldCheck, href: '/enhancements?tab=security' },
    ],
  },
  {
    title: 'CRM operations',
    items: [
      { title: 'Automation', description: 'Create workflow rules for CRM records and follow-ups.', icon: Workflow, href: '/enhancements?tab=automation' },
      { title: 'Communication channels', description: 'Configure email, SMS, and WhatsApp channels. Live delivery requires provider credentials.', icon: Mail, href: '/enhancements?tab=communication' },
      { title: 'Import & data files', description: 'Import CRM records and manage workspace documents.', icon: Database, href: '/import-center' },
      { title: 'Reports & dashboards', description: 'Review CRM activity and workspace performance.', icon: BarChart3, href: '/reports' },
      { title: 'Products & sales records', description: 'Manage products, quotes, invoices, and payments.', icon: Package, href: '/sales/products' },
      { title: 'Marketing campaigns', description: 'Organize marketing campaigns and review their performance.', icon: Mail, href: '/marketing/campaigns' },
      { title: 'Customer support', description: 'Track and manage customer support tickets.', icon: UsersRound, href: '/support/tickets' },
    ],
  },
  {
    title: 'Experience & extensions',
    items: [
      { title: 'Notifications', description: 'Notification delivery preferences are not stored yet.', icon: Bell, tab: 'notifications' },
      { title: 'Appearance', description: 'Choose a theme and compact table layout.', icon: Palette, tab: 'appearance' },
      { title: 'Modules, fields & layouts', description: 'Custom CRM fields, layouts, and modules are not available yet.', icon: Settings, planned: true },
      { title: 'Integrations & extensions', description: 'Provider connection screens will be expanded when credentials are available.', icon: Plug, planned: true },
      { title: 'AI & mobile settings', description: 'AI provider and mobile-app configuration are not available yet.', icon: Smartphone, planned: true },
      { title: 'Marketplace & add-ons', description: 'Extension installation is not available yet.', icon: Blocks, planned: true },
      { title: 'Documents & policies', description: 'Browse documents and workspace privacy information.', icon: FileText, href: '/documents' },
    ],
  },
];

export function SettingsPage({ onLogout }: { onLogout: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<SettingsTab>('profile');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [workspace, setWorkspace] = useState('');
  const [photoError, setPhotoError] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [compact, setCompact] = useState(localStorage.getItem('nexora.compact') === 'true');
  const [theme, setTheme] = useState<'light' | 'black'>(localStorage.getItem('nexora.theme') === 'black' ? 'black' : 'light');
  const profile = useQuery({ queryKey: ['auth-profile'], queryFn: fetchProfile });
  const profilePhoto = useQuery({
    queryKey: ['auth-profile-photo'],
    queryFn: fetchProfilePhoto,
    enabled: tab === 'profile',
    retry: false,
  });
  const saveProfile = useMutation({
    mutationFn: () => updateProfile({ firstName, lastName, organizationName: workspace }),
    onSuccess: (data) => {
      queryClient.setQueryData(['auth-profile'], data);
      localStorage.setItem('nexora.email', data.email);
      localStorage.setItem('nexora.role', data.role ?? '');
      setSaved(true);
      setError('');
      window.setTimeout(() => setSaved(false), 2200);
    },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to save profile.'),
  });
  const savePhoto = useMutation({
    mutationFn: updateProfilePhoto,
    onSuccess: (photo) => {
      queryClient.setQueryData(['auth-profile-photo'], photo);
      setPhotoError('');
    },
    onError: (reason) => setPhotoError(reason instanceof Error ? reason.message : 'Unable to upload profile photo.'),
  });
  const removePhoto = useMutation({
    mutationFn: deleteProfilePhoto,
    onSuccess: () => {
      queryClient.setQueryData(['auth-profile-photo'], null);
      setPhotoError('');
    },
    onError: (reason) => setPhotoError(reason instanceof Error ? reason.message : 'Unable to remove profile photo.'),
  });

  useEffect(() => {
    if (!profile.data) return;
    setFirstName(profile.data.firstName);
    setLastName(profile.data.lastName);
    setWorkspace(profile.data.organizationName ?? '');
  }, [profile.data]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('nexora.theme', theme);
  }, [theme]);

  function saveSettings() {
    if (tab === 'profile' || tab === 'workspace') saveProfile.mutate();
    if (tab === 'appearance') {
      localStorage.setItem('nexora.compact', String(compact));
      localStorage.setItem('nexora.theme', theme);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2200);
    }
  }

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('Choose an image smaller than 5 MB.');
      return;
    }
    if (file.type && !['image/jpeg', 'image/png'].includes(file.type)) {
      setPhotoError('Profile photos must be JPEG or PNG images.');
      return;
    }
    setPhotoError('');
    savePhoto.mutate(file);
  }

  const tabs = [['profile', 'My profile', UserRound], ['workspace', 'Workspace', UsersRound], ['crm', 'All CRM settings', Settings], ['notifications', 'Notifications', Bell], ['security', 'Security', ShieldCheck], ['appearance', 'Appearance', Palette] ] as const;
  const fullName = `${firstName} ${lastName}`.trim();

  return (
    <div className="settings-page">
      <div className="settings-heading">
        <div>
          <p className="form-eyebrow">Workspace control</p>
          <h1>Settings</h1>
          <p>Manage your profile, workspace, access, and CRM setup.</p>
        </div>
        {tab === 'profile' && <Link to="/pricing" className="button-primary settings-upgrade-button"><ArrowUpRight size={16} />Upgrade plan</Link>}
      </div>
      <div className="settings-layout">
        <nav className="settings-nav">
          {tabs.map(([key, label, Icon]) => (
            <button key={key} type="button" className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>
              <Icon size={17} />{label}<ChevronRight size={15} />
            </button>
          ))}
        </nav>
        <main className="settings-card">
  {profile.isLoading && <p className="text-sm text-slate-500">Loading profile...</p>}
  {profile.error && <p className="form-error">Unable to load your profile. Please try again.</p>}
  {!profile.isLoading && !profile.error && tab === 'profile' && <><SettingTitle icon={<UserRound size={18} />} title="My profile" description="Your identity as stored in the CRM account." /><div className="profile-banner"><div className="profile-avatar">{profilePhoto.data ? <img className="profile-avatar-photo" src={profilePhoto.data} alt={`${fullName || 'Profile'} avatar`} /> : (fullName || profile.data?.email || '?').slice(0, 1).toUpperCase()}</div><div className="profile-banner-copy"><h3>{fullName || 'Profile'}</h3><p>{profile.data?.email} · {profile.data?.role ?? 'Role not assigned'}</p></div><div className="profile-photo-actions"><button type="button" disabled={savePhoto.isPending || profilePhoto.isLoading} onClick={() => photoInputRef.current?.click()}><Camera size={14} />{savePhoto.isPending ? 'Uploading...' : profilePhoto.data ? 'Change photo' : 'Add photo'}</button>{profilePhoto.data && <button type="button" className="remove-profile-photo" disabled={removePhoto.isPending} onClick={() => removePhoto.mutate()}><Trash2 size={14} />{removePhoto.isPending ? 'Removing...' : 'Remove'}</button>}<input ref={photoInputRef} type="file" accept="image/jpeg,image/png" hidden onChange={handlePhotoChange} /></div></div>{photoError && <p className="form-error">{photoError}</p>}{profilePhoto.isError && <p className="form-error">Unable to load your profile photo.</p>}<div className="settings-fields"><label>User ID<input value={profile.data?.userNumber ?? ''} readOnly /></label><label>First name<input value={firstName} onChange={(event) => setFirstName(event.target.value)} /></label><label>Last name<input value={lastName} onChange={(event) => setLastName(event.target.value)} /></label><label>Work email<input value={profile.data?.email ?? ''} readOnly type="email" /></label><label>Role<input value={profile.data?.role ?? ''} readOnly /></label></div></>}
  {!profile.isLoading && !profile.error && tab === 'workspace' && <><SettingTitle icon={<UsersRound size={18} />} title="Workspace" description="Workspace information stored with your user account." /><div className="settings-fields"><label>Workspace name<input value={workspace} onChange={(event) => setWorkspace(event.target.value)} /></label><label>Created date<input value={profile.data?.createdAt ? new Date(profile.data.createdAt).toLocaleDateString() : 'Not provided'} readOnly /></label></div></>}
  {tab === 'crm' && <><SettingTitle icon={<Settings size={18} />} title="All CRM settings" description="Enzo-style setup areas grouped around the settings Enzo supports today." /><div className="settings-directory">{settingsGroups.map((group) => <section className="settings-directory-group" key={group.title}><h3>{group.title}</h3><div className="settings-directory-grid">{group.items.map((item) => { const Icon = item.icon; const content = <><span className="settings-directory-icon"><Icon size={17} /></span><span className="settings-directory-copy"><b>{item.title}</b><small>{item.description}</small>{item.planned && <em>Not available yet</em>}</span>{item.href && <ArrowUpRight className="settings-directory-arrow" size={16} aria-hidden="true" />}</>; if (item.tab) return <button className="settings-directory-card" key={item.title} type="button" onClick={() => setTab(item.tab!)}>{content}</button>; if (item.href) return <Link className="settings-directory-card" key={item.title} to={item.href}>{content}</Link>; return <div className="settings-directory-card is-planned" key={item.title} aria-disabled="true">{content}</div>; })}</div></section>)}</div></>}
  {tab === 'notifications' && <><SettingTitle icon={<Bell size={18} />} title="Notifications" description="Notification delivery is not configured for this account yet." /><p className="text-sm text-slate-500">No notification preferences are stored by the CRM backend, so these controls are unavailable.</p></>}
  {tab === 'security' && <><SettingTitle icon={<ShieldCheck size={18} />} title="Security" description="Manage password, multi-factor authentication, and active sessions." /><div className="security-row"><KeyRound size={20} /><div><h3>Account security</h3><p>Update your password, enable MFA, and review sign-in sessions.</p></div><Link to="/enhancements?tab=security">Open security controls <ArrowUpRight size={14} /></Link></div></>}
  {tab === 'appearance' && <><SettingTitle icon={<Palette size={18} />} title="Appearance" description="Tune the workspace for your daily rhythm." /><Toggle label="Compact tables" description="Fit more records into module list views." checked={compact} onChange={setCompact} /><div className="theme-choice"><div><h3>Color theme</h3><p>Choose the workspace color used across CRM pages.</p></div><div className="theme-options"><button type="button" className={theme === 'light' ? 'active' : ''} onClick={() => setTheme('light')}><span className="theme-swatch theme-swatch-light" />Light{theme === 'light' && <Check size={15} />}</button><button type="button" className={theme === 'black' ? 'active' : ''} onClick={() => setTheme('black')}><span className="theme-swatch theme-swatch-black" />Black{theme === 'black' && <Check size={15} />}</button></div></div></>}
  {error && <p className="form-error">{error}</p>}
  {saved && <p className="saved-notice"><Check size={15} /> {tab === 'appearance' ? 'Appearance saved' : 'Profile saved'}</p>}
  <div className="settings-bottom-actions">
    <button type="button" className="button-secondary" onClick={() => navigate('/dashboard')}>Cancel</button>
    <button type="button" className="button-primary" disabled={saveProfile.isPending || profile.isLoading || tab === 'notifications' || tab === 'security' || tab === 'crm'} onClick={saveSettings}><Save size={16} /> {saveProfile.isPending ? 'Saving...' : saved ? 'Saved' : 'Save changes'}</button>
    <button type="button" className="settings-sign-out" onClick={onLogout}><LogOut size={16} />Sign out</button>
  </div>
        </main>
      </div>
    </div>
  );
}

function SettingTitle({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) { return <div className="setting-title"><span>{icon}</span><div><h2>{title}</h2><p>{description}</p></div></div>; }
function Toggle({ label, description, checked, onChange }: { label: string; description: string; checked: boolean; onChange: (value: boolean) => void }) { return <label className="toggle-row"><span><b>{label}</b><small>{description}</small></span><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /><i /></label>; }
