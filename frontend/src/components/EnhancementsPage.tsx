import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ComponentType } from 'react';
import { Bot, KeyRound, Mail, Send, ShieldCheck, UsersRound, Workflow } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import {
  changePassword,
  createRbacRole,
  createAutomationRule,
  createCommunicationChannel,
  deleteAutomationRule,
  disableMfa,
  enableMfa,
  fetchAutomationRules,
  fetchCommunicationChannels,
  fetchCommunicationMessages,
  fetchFollowUpReminderSettings,
  fetchProfile,
  fetchRbacCatalog,
  fetchSecurityStatus,
  fetchSessions,
  fetchWorkspace,
  fetchWorkspaceInvitations,
  fetchWorkspaceMembers,
  inviteWorkspaceMember,
  removeWorkspaceMember,
  requestEmailVerification,
  resendWorkspaceInvitation,
  revokeWorkspaceInvitation,
  sendCommunication,
  saveFollowUpReminderSettings,
  setupMfa,
  updateWorkspaceMemberRole,
  updateRbacRole,
  updateRolePermissions,
  type FollowUpReminderSettings,
} from '../lib/crmApi';

type Tab = 'workspace' | 'security' | 'automation' | 'communication' | 'roles';

function isEnhancementsTab(value: string | null): value is Tab {
  return value === 'workspace'
    || value === 'security'
    || value === 'automation'
    || value === 'communication'
    || value === 'roles';
}

export function EnhancementsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const [tab, setTab] = useState<Tab>(() => isEnhancementsTab(requestedTab) ? requestedTab : 'workspace');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const profile = useQuery({ queryKey: ['auth-profile'], queryFn: fetchProfile });
  const workspace = useQuery({ queryKey: ['workspace'], queryFn: fetchWorkspace });
  const members = useQuery({ queryKey: ['workspace-members'], queryFn: fetchWorkspaceMembers });
  const invitations = useQuery({ queryKey: ['workspace-invitations'], queryFn: fetchWorkspaceInvitations });
  const sessions = useQuery({ queryKey: ['auth-sessions'], queryFn: fetchSessions });
  const securityStatus = useQuery({ queryKey: ['auth-security-status'], queryFn: fetchSecurityStatus });
  const rbac = useQuery({ queryKey: ['rbac-catalog'], queryFn: fetchRbacCatalog });
  const rules = useQuery({ queryKey: ['automation-rules'], queryFn: fetchAutomationRules });
  const reminderSettings = useQuery({ queryKey: ['follow-up-reminder-settings'], queryFn: fetchFollowUpReminderSettings });
  const channels = useQuery({ queryKey: ['communication-channels'], queryFn: fetchCommunicationChannels });
  const messages = useQuery({ queryKey: ['communication-messages'], queryFn: fetchCommunicationMessages });
  const [reminderDraft, setReminderDraft] = useState<FollowUpReminderSettings | null>(null);
  useEffect(() => {
    if (reminderSettings.data) setReminderDraft(reminderSettings.data);
  }, [reminderSettings.data]);
  const saveReminderSettings = useMutation({
    mutationFn: saveFollowUpReminderSettings,
    onSuccess: () => {
      setNotice('Follow-up reminder settings saved.');
      queryClient.invalidateQueries({ queryKey: ['follow-up-reminder-settings'] });
    },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to save follow-up reminder settings'),
  });

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('VIEWER');
  const invite = useMutation({
    mutationFn: () => inviteWorkspaceMember({ email: inviteEmail, role: inviteRole }),
    onSuccess: (data) => {
      setNotice(
        data.addedExistingUser
          ? `${data.email} already had an account and was added to the workspace directly.`
          : data.emailSent
            ? `Invitation sent to ${data.email}.`
            : `Invitation created for ${data.email}, but email was not sent (${data.warning}). Manual link: ${data.invitationUrl}`,
      );
      setInviteEmail('');
      queryClient.invalidateQueries({ queryKey: ['workspace-members'] });
    },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to create invitation'),
  });

  const resendInvitation = useMutation({
    mutationFn: (id: string) => resendWorkspaceInvitation(id),
    onSuccess: (data) => {
      setNotice(data.emailSent
        ? `Invitation resent to ${data.email}.`
        : `Invitation refreshed for ${data.email}, but email was not sent (${data.warning}). Manual link: ${data.invitationUrl}`);
      queryClient.invalidateQueries({ queryKey: ['workspace-invitations'] });
    },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to resend invitation'),
  });
  const revokeInvitation = useMutation({
    mutationFn: (id: string) => revokeWorkspaceInvitation(id),
    onSuccess: () => {
      setNotice('Invitation revoked.');
      queryClient.invalidateQueries({ queryKey: ['workspace-invitations'] });
    },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to revoke invitation'),
  });

  const [selectedRole, setSelectedRole] = useState('');
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleScope, setNewRoleScope] = useState<'TEAM' | 'ASSIGNED'>('TEAM');
  const createRole = useMutation({
    mutationFn: () => createRbacRole({
      name: newRoleName,
      description: `${newRoleName} custom role`,
      dataScope: newRoleScope,
    }),
    onSuccess: (role) => {
      setNotice(`Role ${role.name} created.`);
      setNewRoleName('');
      setSelectedRole(role.name);
      queryClient.invalidateQueries({ queryKey: ['rbac-catalog'] });
    },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to create role'),
  });
  const roleDataScope = useMutation({
    mutationFn: ({ roleName, dataScope }: { roleName: string; dataScope: 'SYSTEM' | 'TEAM' | 'ASSIGNED' }) =>
      updateRbacRole(roleName, { dataScope }),
    onSuccess: () => {
      setNotice('Role data visibility updated.');
      queryClient.invalidateQueries({ queryKey: ['rbac-catalog'] });
    },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to update role visibility'),
  });
  const rolePermissions = useMutation({
    mutationFn: ({ roleName, permissions }: { roleName: string; permissions: string[] }) =>
      updateRolePermissions(roleName, permissions),
    onSuccess: () => {
      setNotice('Role permissions updated.');
      queryClient.invalidateQueries({ queryKey: ['rbac-catalog'] });
    },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to update role permissions'),
  });

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const password = useMutation({
    mutationFn: () => changePassword(currentPassword, newPassword),
    onSuccess: () => { setNotice('Password changed. Existing refresh sessions were revoked.'); setCurrentPassword(''); setNewPassword(''); },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to change password'),
  });
  const verifyEmail = useMutation({
    mutationFn: () => requestEmailVerification(profile.data?.email ?? ''),
    onSuccess: () => setNotice('Verification email sent.'),
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to send verification email'),
  });
  const mfaSetup = useMutation({
    mutationFn: setupMfa,
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to set up MFA'),
  });
  const [mfaCode, setMfaCode] = useState('');
  const enable = useMutation({
    mutationFn: () => enableMfa(mfaCode),
    onSuccess: () => { setNotice('MFA enabled.'); setMfaCode(''); },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to enable MFA'),
  });
  const disable = useMutation({
    mutationFn: () => disableMfa(mfaCode),
    onSuccess: () => { setNotice('MFA disabled.'); setMfaCode(''); },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to disable MFA'),
  });

  const [ruleName, setRuleName] = useState('');
  const [ruleTrigger, setRuleTrigger] = useState('record_created');
  const [ruleModule, setRuleModule] = useState('leads');
  const [conditionField, setConditionField] = useState('status');
  const [conditionValue, setConditionValue] = useState('Qualified');
  const [actionType, setActionType] = useState('CREATE_TASK');
  const [actionValue, setActionValue] = useState('Follow up');
  const createRule = useMutation({
    mutationFn: () => createAutomationRule({
      name: ruleName,
      trigger: ruleTrigger,
      module: ruleModule,
      enabled: true,
      conditions: [{ field: conditionField, operator: 'equals', value: conditionValue }],
      actions: actionType === 'CREATE_TASK'
        ? [{ type: 'CREATE_TASK', title: actionValue, status: 'TODO', priority: 'MEDIUM' }]
        : [{ type: actionType, field: conditionField, value: actionValue }],
    }),
    onSuccess: () => {
      setNotice('Automation rule created.');
      setRuleName('');
      queryClient.invalidateQueries({ queryKey: ['automation-rules'] });
    },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to create automation rule'),
  });
  const deleteRule = useMutation({
    mutationFn: (id: string) => deleteAutomationRule(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['automation-rules'] }),
  });

  const [channelType, setChannelType] = useState('EMAIL');
  const [channelName, setChannelName] = useState('');
  const createChannel = useMutation({
    mutationFn: () => createCommunicationChannel({
      channelType,
      name: channelName,
      provider: channelType === 'EMAIL' ? 'SMTP' : 'TWILIO',
      configuration: {},
      enabled: true,
    }),
    onSuccess: () => { setNotice('Channel configured.'); setChannelName(''); queryClient.invalidateQueries({ queryKey: ['communication-channels'] }); },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to configure channel'),
  });
  const [sendTo, setSendTo] = useState('');
  const [sendSubject, setSendSubject] = useState('');
  const [sendBody, setSendBody] = useState('');
  const send = useMutation({
    mutationFn: () => sendCommunication({ channelType, to: sendTo, subject: sendSubject, body: sendBody }),
    onSuccess: () => { setNotice('Message sent.'); setSendBody(''); queryClient.invalidateQueries({ queryKey: ['communication-messages'] }); },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to send message'),
  });

  const tabs: Array<[Tab, string, ComponentType<{ size?: number }>]> = [
    ['workspace', 'Workspace', UsersRound],
    ['security', 'Security', ShieldCheck],
    ['automation', 'Automation', Workflow],
    ['communication', 'Communication', Mail],
    ['roles', 'Roles & Permissions', ShieldCheck],
  ];

  return <div className="enhancements-page space-y-6 p-6">
    <div className="enhancements-header"><p className="form-eyebrow">CRM control center</p><h1 className="enhancements-title text-3xl font-semibold">Workspace, Security & Automation</h1><p className="enhancements-description mt-1 text-sm text-slate-500">Manage team access, account protection, workflow automation, and communication channels.</p></div>
    {error && <p className="form-error">{error}</p>}
    {notice && <p className="saved-notice">{notice}</p>}
    <div className="enhancements-tabs flex flex-wrap gap-2">{tabs.map(([key, label, Icon]) => <button key={key} type="button" className={`enhancements-tab button-secondary ${key === 'roles' ? 'enhancements-tab-roles' : ''} ${tab === key ? 'bg-brand-50 text-brand-700' : ''}`} onClick={() => { setTab(key); setSearchParams({ tab: key }); setError(''); setNotice(''); }}><Icon size={15} />{label}</button>)}</div>

    {tab === 'workspace' && <div className="grid gap-5 lg:grid-cols-2">
      <section className="form-card p-6"><h2 className="text-xl font-semibold">Workspace</h2><p className="mt-1 text-sm text-slate-500">{workspace.data?.name ?? 'Loading...'}</p><div className="mt-5 grid gap-3"><label className="wide-field">Invite email<input value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="teammate@example.com" /></label><label className="wide-field">Role<select value={inviteRole} onChange={(event) => setInviteRole(event.target.value)}><option value="VIEWER">Viewer</option><option value="SALES_REP">Sales representative</option><option value="SALES_MANAGER">Sales manager</option><option value="MARKETING_MANAGER">Marketing manager</option><option value="SUPPORT_AGENT">Support agent</option><option value="ACCOUNTANT">Accountant</option><option value="ADMIN">Admin</option></select></label><button type="button" className="button-primary" disabled={!inviteEmail || invite.isPending} onClick={() => invite.mutate()}><UsersRound size={15} /> Create invitation</button></div></section>
      <section className="form-card p-6"><h2 className="text-xl font-semibold">Members</h2><div className="mt-4 space-y-3">{members.data?.map((member) => <div key={member.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"><div><b className="text-sm">{member.firstName} {member.lastName}</b><p className="text-xs text-slate-500">{member.email} · User ID: {member.userNumber}</p></div><div className="flex gap-2"><select value={member.role} onChange={(event) => {
        const role = event.target.value;
        queryClient.setQueryData(['workspace-members'], (current: typeof members.data) => current?.map((item) => item.id === member.id ? { ...item, role } : item));
        updateWorkspaceMemberRole(member.id, role).then(() => queryClient.invalidateQueries({ queryKey: ['workspace-members'] })).catch((reason) => setError(reason instanceof Error ? reason.message : 'Unable to update role'));
      }}><option value="VIEWER">Viewer</option><option value="SALES_REP">Sales rep</option><option value="SALES_MANAGER">Sales manager</option><option value="MARKETING_MANAGER">Marketing manager</option><option value="SUPPORT_AGENT">Support agent</option><option value="ACCOUNTANT">Accountant</option><option value="ADMIN">Admin</option></select><button type="button" className="button-secondary" onClick={() => removeWorkspaceMember(member.id).then(() => queryClient.invalidateQueries({ queryKey: ['workspace-members'] }))}>Remove</button></div></div>)}</div></section>
      <section className="form-card p-6 lg:col-span-2"><h2 className="text-xl font-semibold">Invitations</h2><div className="mt-4 space-y-3">{invitations.data?.map((invitation) => <div key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"><div><b className="text-sm">{invitation.email}</b><p className="text-xs text-slate-500">{invitation.role} · {invitation.status}</p></div>{invitation.status === 'PENDING' && <div className="flex gap-2"><button type="button" className="button-secondary" disabled={resendInvitation.isPending} onClick={() => resendInvitation.mutate(invitation.id)}>Resend</button><button type="button" className="button-secondary" disabled={revokeInvitation.isPending} onClick={() => revokeInvitation.mutate(invitation.id)}>Revoke</button></div>}</div>)}</div></section>
    </div>}

    {tab === 'security' && <div className="grid gap-5 lg:grid-cols-2">
      <section className="form-card p-6"><h2 className="text-xl font-semibold">Password & email</h2><div className="mt-5 grid gap-3"><label className="wide-field">Current password<input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label><label className="wide-field">New password<input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label><button type="button" className="button-primary" disabled={!currentPassword || newPassword.length < 8 || password.isPending} onClick={() => password.mutate()}><KeyRound size={15} /> Change password</button><button type="button" className="button-secondary" disabled={verifyEmail.isPending} onClick={() => verifyEmail.mutate()}><Mail size={15} /> Send email verification</button></div></section>
      <section className="form-card p-6"><h2 className="text-xl font-semibold">Two-factor authentication</h2><p className="mt-1 text-sm text-slate-500">Use an authenticator app. The setup URI is shown only for this session.</p><button type="button" className="button-secondary mt-4" onClick={() => mfaSetup.mutate()}><ShieldCheck size={15} /> Create MFA setup</button>{mfaSetup.data && <div className="mt-4 rounded-xl border border-slate-200 p-4"><p className="text-xs text-slate-500">Secret</p><code className="block break-all text-sm">{mfaSetup.data.secret}</code><p className="mt-3 text-xs text-slate-500">Authenticator URI</p><code className="block break-all text-xs">{mfaSetup.data.uri}</code></div>}<label className="wide-field mt-4">Authenticator code<input value={mfaCode} onChange={(event) => setMfaCode(event.target.value)} placeholder="6-digit code" /></label><div className="mt-3 flex gap-2"><button type="button" className="button-primary" disabled={mfaCode.length !== 6} onClick={() => enable.mutate()}><ShieldCheck size={15} /> Enable MFA</button><button type="button" className="button-secondary" disabled={mfaCode.length !== 6} onClick={() => disable.mutate()}>Disable MFA</button></div></section>
      <section className="form-card p-6"><h2 className="text-xl font-semibold">Login protection</h2><div className="mt-4 grid gap-3 text-sm"><p><b>Failed attempts:</b> {securityStatus.data?.failedAttempts ?? 0} / {securityStatus.data?.maxFailedAttempts ?? 5}</p><p><b>Protection window:</b> {securityStatus.data?.windowMinutes ?? 15} minutes</p><p className={securityStatus.data?.locked ? 'text-rose-600' : 'text-emerald-600'}>{securityStatus.data?.locked ? `Login locked until ${new Date(securityStatus.data.lockUntil ?? '').toLocaleTimeString()}` : 'Login is currently available'}</p></div></section>
      <section className="form-card p-6"><h2 className="text-xl font-semibold">Account status</h2><div className="mt-4 grid gap-3 text-sm"><p><b>Email verified:</b> {securityStatus.data?.emailVerified ? 'Yes' : 'No'}</p><p><b>Two-factor authentication:</b> {securityStatus.data?.mfaEnabled ? 'Enabled' : 'Disabled'}</p></div></section>
      <section className="form-card p-6 lg:col-span-2"><h2 className="text-xl font-semibold">Active sessions</h2><div className="mt-4 grid gap-2">{sessions.data?.map((session) => <div key={session.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm"><span>Created {new Date(session.createdAt).toLocaleString()}</span><span className={session.revokedAt ? 'text-rose-600' : 'text-emerald-600'}>{session.revokedAt ? 'Revoked' : 'Active'}</span></div>)}</div></section>
    </div>}

    {tab === 'automation' && <div className="space-y-5">
      <section className="form-card p-6">
        <h2 className="text-xl font-semibold">Automatic follow-up reminders</h2>
        <p className="mt-1 text-sm text-slate-500">Create a high-priority task and notify the record owner when a lead or deal has gone quiet.</p>
        {reminderSettings.error && <p className="form-error mt-3">Unable to load reminder settings: {reminderSettings.error instanceof Error ? reminderSettings.error.message : 'Please try again.'}</p>}
        {reminderSettings.isLoading || !reminderDraft ? <p className="mt-4 text-sm text-slate-500">Loading reminder settings...</p> : <>
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            <label className="wide-field">Lead unchanged for (days)<input type="number" min="1" max="90" value={reminderDraft.leadStaleDays} onChange={(event) => setReminderDraft((current) => current ? { ...current, leadStaleDays: Number(event.target.value) } : current)} /></label>
            <label className="wide-field">Deal unchanged for (days)<input type="number" min="1" max="90" value={reminderDraft.dealStalledDays} onChange={(event) => setReminderDraft((current) => current ? { ...current, dealStalledDays: Number(event.target.value) } : current)} /></label>
            <label className="wide-field">Repeat reminder every (days)<input type="number" min="1" max="90" value={reminderDraft.repeatDays} onChange={(event) => setReminderDraft((current) => current ? { ...current, repeatDays: Number(event.target.value) } : current)} /></label>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3">
              <input type="checkbox" checked={reminderDraft.leadEnabled} onChange={(event) => setReminderDraft((current) => current ? { ...current, leadEnabled: event.target.checked } : current)} />
              <span><b className="block text-sm">Untouched lead reminders</b><small className="text-xs text-slate-500">Skip converted, lost, and closed leads.</small></span>
            </label>
            <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3">
              <input type="checkbox" checked={reminderDraft.dealEnabled} onChange={(event) => setReminderDraft((current) => current ? { ...current, dealEnabled: event.target.checked } : current)} />
              <span><b className="block text-sm">Stalled deal reminders</b><small className="text-xs text-slate-500">Skip won, lost, and closed deals.</small></span>
            </label>
          </div>
          <button type="button" className="button-primary mt-4" disabled={saveReminderSettings.isPending} onClick={() => saveReminderSettings.mutate(reminderDraft)}>
            {saveReminderSettings.isPending ? 'Saving...' : 'Save reminder settings'}
          </button>
          <p className="mt-3 text-xs text-slate-500">Only one open follow-up task is kept per record and rule. If the record remains stale, an in-app notification is repeated at the interval above.</p>
        </>}
      </section>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="form-card p-6"><h2 className="text-xl font-semibold">Create workflow rule</h2><div className="mt-5 grid gap-3"><label className="wide-field">Rule name<input value={ruleName} onChange={(event) => setRuleName(event.target.value)} /></label><label className="wide-field">Trigger<select value={ruleTrigger} onChange={(event) => setRuleTrigger(event.target.value)}><option value="record_created">Record created</option><option value="record_updated">Record updated</option><option value="lead_status_changed">Lead status changed</option><option value="task_status_changed">Task status changed</option></select></label><label className="wide-field">Module<select value={ruleModule} onChange={(event) => setRuleModule(event.target.value)}><option value="leads">Leads</option><option value="contacts">Contacts</option><option value="deals">Deals</option><option value="tasks">Tasks</option></select></label><label className="wide-field">Condition field<input value={conditionField} onChange={(event) => setConditionField(event.target.value)} /></label><label className="wide-field">Condition value<input value={conditionValue} onChange={(event) => setConditionValue(event.target.value)} /></label><label className="wide-field">Action<select value={actionType} onChange={(event) => setActionType(event.target.value)}><option value="CREATE_TASK">Create task</option><option value="ASSIGN_OWNER">Assign owner</option><option value="LEAD_SCORE">Set lead score</option><option value="SET_FIELD">Set field</option></select></label><label className="wide-field">Action value<input value={actionValue} onChange={(event) => setActionValue(event.target.value)} /></label><button type="button" className="button-primary" disabled={!ruleName || createRule.isPending} onClick={() => createRule.mutate()}><Bot size={15} /> Create rule</button></div></section>
        <section className="form-card p-6"><h2 className="text-xl font-semibold">Active rules</h2><div className="mt-4 space-y-3">{rules.data?.map((rule) => <div key={rule.id} className="rounded-xl border border-slate-200 p-4"><div className="flex items-center justify-between"><b>{rule.name}</b><button type="button" className="button-secondary" onClick={() => deleteRule.mutate(rule.id)}>Delete</button></div><p className="mt-1 text-xs text-slate-500">{rule.trigger} · {rule.module ?? 'All modules'} · {rule.enabled ? 'Enabled' : 'Disabled'}</p></div>)}</div></section>
      </div>
    </div>}

    {tab === 'roles' && <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
      <section className="form-card p-6"><h2 className="text-xl font-semibold">Roles</h2><p className="mt-1 text-sm text-slate-500">Select a role to configure action permissions and data visibility.</p><div className="mt-4 grid gap-2">{rbac.data?.roles.map((role) => <button type="button" key={role.id} onClick={() => setSelectedRole(role.name)} className={`rounded-xl border p-3 text-left ${selectedRole === role.name ? 'border-brand-500 bg-brand-50' : 'border-slate-200'}`}><b className="block text-sm">{role.name.replaceAll('_', ' ')}</b><span className="text-xs text-slate-500">{role.dataScope} data · {role.systemRole ? 'System role' : 'Customizable'}</span></button>)}</div><div className="mt-5 border-t border-slate-200 pt-4"><label className="wide-field">New role name<input value={newRoleName} onChange={(event) => setNewRoleName(event.target.value)} /></label><label className="wide-field mt-3">Data visibility<select value={newRoleScope} onChange={(event) => setNewRoleScope(event.target.value as 'TEAM' | 'ASSIGNED')}><option value="TEAM">Team data</option><option value="ASSIGNED">Assigned data</option></select></label><button type="button" className="button-primary mt-3" disabled={!newRoleName.trim() || createRole.isPending} onClick={() => createRole.mutate()}>Create role</button></div></section>
      <section className="form-card p-6"><h2 className="text-xl font-semibold">Role permissions</h2>{selectedRole ? <><p className="mt-1 text-sm text-slate-500">Permissions for {selectedRole.replaceAll('_', ' ')}.</p>{(() => { const role = rbac.data?.roles.find((item) => item.name === selectedRole); return role && !role.systemRole ? <label className="wide-field mt-4">Data visibility<select value={role.dataScope} onChange={(event) => roleDataScope.mutate({ roleName: role.name, dataScope: event.target.value as 'SYSTEM' | 'TEAM' | 'ASSIGNED' })}><option value="TEAM">Team data</option><option value="ASSIGNED">Assigned data</option></select></label> : null; })()}<div className="mt-5 grid gap-3 sm:grid-cols-2">{rbac.data?.permissions.map((permission) => {
        const role = rbac.data?.roles.find((item) => item.name === selectedRole);
        const checked = role?.permissions.includes(permission.name) ?? false;
        return <label key={permission.id} className="flex items-start gap-3 rounded-xl border border-slate-200 p-3"><input type="checkbox" checked={checked} disabled={role?.systemRole} onChange={(event) => {
          const next = event.target.checked
            ? [...(role?.permissions ?? []), permission.name]
            : (role?.permissions ?? []).filter((name) => name !== permission.name);
          rolePermissions.mutate({ roleName: selectedRole, permissions: next });
        }} /><span><b className="block text-sm">{permission.module ?? 'System'} · {permission.action ?? permission.name}</b><small className="text-xs text-slate-500">{permission.description}</small></span></label>;
      })}</div></> : <p className="mt-4 text-sm text-slate-500">Select a role to view permissions.</p>}</section>
    </div>}

    {tab === 'communication' && <div className="grid gap-5 lg:grid-cols-2">
      <section className="form-card p-6"><h2 className="text-xl font-semibold">Channel</h2><div className="mt-5 grid gap-3"><label className="wide-field">Channel<select value={channelType} onChange={(event) => setChannelType(event.target.value)}><option value="EMAIL">Email</option><option value="SMS">SMS</option><option value="WHATSAPP">WhatsApp</option></select></label><label className="wide-field">Name<input value={channelName} onChange={(event) => setChannelName(event.target.value)} /></label><button type="button" className="button-primary" disabled={!channelName || createChannel.isPending} onClick={() => createChannel.mutate()}><Mail size={15} /> Configure channel</button></div><div className="mt-5 space-y-2">{channels.data?.map((channel) => <div key={channel.id} className="rounded-xl border border-slate-200 p-3 text-sm"><b>{channel.name}</b><p className="text-xs text-slate-500">{channel.channelType} · {channel.provider}</p></div>)}</div></section>
      <section className="form-card p-6"><h2 className="text-xl font-semibold">Send message</h2><div className="mt-5 grid gap-3"><label className="wide-field">Recipient<input value={sendTo} onChange={(event) => setSendTo(event.target.value)} /></label><label className="wide-field">Subject<input value={sendSubject} onChange={(event) => setSendSubject(event.target.value)} /></label><label className="wide-field">Message<textarea rows={5} value={sendBody} onChange={(event) => setSendBody(event.target.value)} /></label><button type="button" className="button-primary" disabled={!sendTo || !sendBody || send.isPending} onClick={() => send.mutate()}><Send size={15} /> Send</button></div></section>
      <section className="form-card p-6 lg:col-span-2"><h2 className="text-xl font-semibold">Recent messages</h2><div className="mt-4 space-y-2">{messages.data?.slice(0, 10).map((message) => <div key={String(message.id)} className="rounded-xl border border-slate-200 p-3 text-sm"><b>{String(message.channelType)} · {String(message.direction)}</b><p className="text-slate-600">{String(message.subject ?? message.body)}</p><small className="text-slate-400">{String(message.status)}</small></div>)}</div></section>
    </div>}
  </div>;
}
