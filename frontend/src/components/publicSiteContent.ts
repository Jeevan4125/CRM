export const publicFaqs = [
  {
    question: 'What is a CRM?',
    answer: 'A customer relationship management system helps a team organize customer details, conversations, sales opportunities, and follow-up work in one place.',
  },
  {
    question: 'How does this CRM help businesses?',
    answer: 'Enzo CRM gives teams a shared workspace for customer records, sales activity, assignments, and reports so day-to-day work is easier to coordinate.',
  },
  {
    question: 'Can I manage leads and contacts?',
    answer: 'Yes. Leads and contacts have dedicated modules, and company and deal records can be connected to the people your team works with.',
  },
  {
    question: 'Can I assign tasks to team members?',
    answer: 'Tasks can include an assignee, due date, priority, and status to make follow-up ownership clearer.',
  },
  {
    question: 'Does the CRM support different user roles?',
    answer: 'Yes. The workspace supports roles, configurable permissions, and team or assigned-record visibility. Public signup is limited to Employee and Manager roles.',
  },
  {
    question: 'Can I generate reports?',
    answer: 'Reports and dashboards help authorized users review CRM activity and sales information available within their access scope.',
  },
  {
    question: 'Is my business data secure?',
    answer: 'The application enforces authorization on the backend and supports account protections such as multi-factor authentication. Security also depends on how the service is deployed and configured.',
  },
  {
    question: 'How do I create a CRM account?',
    answer: 'Choose Get started, enter your workspace details, and select Employee or Manager. If you are joining an existing workspace, use the invitation link so its administrator-assigned role is applied.',
  },
];

export type PublicInfoPageContent = {
  category: 'Solutions' | 'Resources';
  title: string;
  description: string;
  summary: string;
  points: Array<{ title: string; description: string }>;
  showFaqs?: boolean;
};

export const publicInfoPages: Record<string, PublicInfoPageContent> = {
  '/solutions/sales-teams': {
    category: 'Solutions',
    title: 'A clearer day for sales teams',
    description: 'Keep leads, contacts, deals, and next steps connected from the first enquiry through the sales pipeline.',
    summary: 'Give representatives and managers a shared view of customer context and work ownership.',
    points: [
      { title: 'Keep lead context together', description: 'Capture enquiry details, ownership, and follow-up activity in the lead record.' },
      { title: 'Understand the pipeline', description: 'Review deals by stage, value, expected close date, and assigned owner.' },
      { title: 'Make follow-up visible', description: 'Create tasks, calls, and meetings with clear owners and due dates.' },
      { title: 'Coordinate handoffs', description: 'Use connected contact, company, and deal records to preserve useful customer context.' },
    ],
  },
  '/solutions/everyday-operations': {
    category: 'Solutions',
    title: 'Keep everyday operations organized',
    description: 'Coordinate tasks, customer communication, and repeatable follow-ups from the same workspace as your CRM records.',
    summary: 'Make routine work easier to track without losing people’s ownership of customer decisions.',
    points: [
      { title: 'Plan daily activity', description: 'Organize tasks, calls, and meetings by assignee, due date, and status.' },
      { title: 'Connect communication', description: 'Keep customer messaging associated with the relevant CRM conversation and records.' },
      { title: 'Automate repeatable steps', description: 'Use configured workflow rules for assignments, reminders, and task creation.' },
      { title: 'Review work in context', description: 'Use activity history and reports within the permissions configured for your role.' },
    ],
  },
  '/solutions/growing-teams': {
    category: 'Solutions',
    title: 'Give growing teams clear access',
    description: 'Bring people into one workspace with roles, configurable actions, and record visibility appropriate to their work.',
    summary: 'Separate what a teammate can do from which customer records they can see.',
    points: [
      { title: 'Set role-based actions', description: 'Configure permissions for common actions such as viewing, creating, editing, assigning, and exporting.' },
      { title: 'Scope record visibility', description: 'Use workspace, team, or assigned-record visibility according to the role.' },
      { title: 'Keep administration controlled', description: 'Reserve system and role configuration for authorized administrators.' },
      { title: 'Support team handoffs', description: 'Share assigned activities and customer context while maintaining record ownership.' },
    ],
  },
  '/resources/automation': {
    category: 'Resources',
    title: 'A practical guide to CRM automation',
    description: 'Use workflow rules to make routine steps consistent while keeping the team responsible for customer decisions.',
    summary: 'Automation can route work and create reminders; people continue to own the conversation and outcome.',
    points: [
      { title: 'Assign new work', description: 'Route leads to the appropriate team or owner using your configured rules.' },
      { title: 'Create follow-up tasks', description: 'Generate reminders when records reach a chosen condition or stage.' },
      { title: 'Keep deals moving', description: 'Use stage-related actions and notifications to make the next step visible.' },
      { title: 'Track service expectations', description: 'Use configured reminders and SLA workflows to bring time-sensitive work to attention.' },
    ],
  },
  '/resources/analytics': {
    category: 'Resources',
    title: 'Understand activity with CRM reports',
    description: 'Use reports and dashboards to review customer activity, sales pipeline, and work within your access scope.',
    summary: 'Analytics should reflect the records your workspace actually contains and the permissions your role allows.',
    points: [
      { title: 'Review pipeline progress', description: 'See deal stages and values to understand where active opportunities stand.' },
      { title: 'Follow team activity', description: 'Review tasks, calls, meetings, and recent record changes available to your role.' },
      { title: 'Build a useful overview', description: 'Use dashboard cards and charts to focus on the measures relevant to your workspace.' },
      { title: 'Keep reports grounded', description: 'The CRM dashboard uses live workspace data; the homepage preview is separately labeled as illustrative sample content.' },
    ],
  },
  '/resources/duplicate-image-resolution': {
    category: 'Resources',
    title: 'Resolve duplicate images directly within the record',
    description: 'Review image-based duplicate matches and choose the right next step without leaving the CRM record.',
    summary: 'Keep customer records clear by reviewing image matches in context and choosing whether to merge or keep them separate.',
    points: [
      { title: 'Review detected matches', description: 'Image-based duplicate detection surfaces records with similar images so your team can check whether they represent the same customer.' },
      { title: 'Merge confirmed duplicates', description: 'Combine two duplicate records into one master record to keep customer details together.' },
      { title: 'Mark a record as unique', description: 'If a flagged match is not a duplicate, mark the record as unique to keep it as-is and remove it from future duplicate flags.' },
      { title: 'Availability', description: 'Announced under Artificial Intelligence (Zia) for Professional and higher plans, across all data centers, in September 2026.' },
    ],
  },
  '/resources/faq': {
    category: 'Resources',
    title: 'Frequently asked questions',
    description: 'Find answers about Enzo CRM, team roles, records, and getting started.',
    summary: 'These answers describe the current CRM workspace and account setup.',
    points: [],
    showFaqs: true,
  },
};

export type PublicLegalPageContent = {
  title: string;
  description: string;
  sections: Array<{
    title: string;
    paragraphs: string[];
    bullets?: string[];
  }>;
};

export const publicLegalPages: Record<string, PublicLegalPageContent> = {
  '/privacy-policy': {
    title: 'Privacy policy',
    description: 'How this CRM installation handles account, workspace, and browser information.',
    sections: [
      {
        title: 'Information used by the CRM',
        paragraphs: [
          'The CRM processes account details you provide, such as your name and email address, along with the customer records, notes, tasks, activities, and files that workspace members enter or import.',
          'The application uses this information to authenticate users, provide CRM features, apply workspace roles and permissions, and protect the service.',
        ],
      },
      {
        title: 'Browser storage and authentication',
        paragraphs: [
          'When you sign in, the server issues a refresh token in an HttpOnly cookie named nexora.refresh. The cookie is scoped to the authentication API, uses SameSite=Strict, and is configured as Secure in the production profile. The access token is held in browser memory.',
          'The frontend stores the signed-in email and role, appearance preferences, and your cookie choice in this browser’s local storage. These values are not authentication cookies.',
        ],
      },
      {
        title: 'Access to workspace information',
        paragraphs: [
          'CRM records are available to workspace users according to the roles, action permissions, and record visibility configured for the workspace. Workspace administrators are responsible for assigning access appropriately.',
        ],
      },
      {
        title: 'Optional cookies and analytics',
        paragraphs: [
          'The public frontend currently has no analytics or advertising cookie integrations configured. Essential authentication cookies continue to work if you reject optional cookies. Accepting optional cookies records your preference but does not enable a tracking service that is not installed.',
        ],
      },
      {
        title: 'Retention and privacy requests',
        paragraphs: [
          'Data retention periods and the process for access, correction, export, or deletion requests depend on the operator and deployment of this CRM; those details are not configured in this codebase. Contact the administrator or service operator for the deployment you use.',
        ],
      },
      {
        title: 'Security and operator details',
        paragraphs: [
          'The application uses backend authorization and protected authentication cookies, but no online service can guarantee absolute security. The operator should review deployment security and access settings.',
          'The legal identity, privacy contact, applicable jurisdiction, and any jurisdiction-specific rights process must be supplied by the service operator before this policy is used as a final legal notice.',
        ],
      },
    ],
  },
  '/terms-of-service': {
    title: 'Terms of service',
    description: 'The basic conditions for using this CRM workspace. Operator-specific legal terms still need review.',
    sections: [
      {
        title: 'Accounts and workspace access',
        paragraphs: [
          'Keep your account information accurate, protect your sign-in credentials, and use only accounts you are authorized to access. Workspace administrators manage users, roles, permissions, and record visibility.',
        ],
      },
      {
        title: 'Your information and responsibilities',
        paragraphs: [
          'You and your organization are responsible for the information you enter or import, including having the rights and permissions needed to use it in the CRM. Use the platform in accordance with applicable laws and your organization’s policies.',
        ],
      },
      {
        title: 'Acceptable use',
        paragraphs: [
          'Do not use the service to break the law, access another person’s information without authorization, interfere with service security or availability, or attempt to bypass access controls.',
        ],
      },
      {
        title: 'Service changes and availability',
        paragraphs: [
          'Features may change as the service is maintained. This codebase does not define a service-level or uptime commitment; any such commitment must be agreed with the service operator separately.',
        ],
      },
      {
        title: 'Operator and legal terms',
        paragraphs: [
          'The service operator’s legal name, governing law, commercial terms, limitation of liability, and formal notice process are not configured in this project. The operator should complete and review those terms before presenting them as a binding agreement.',
        ],
      },
    ],
  },
  '/cookie-policy': {
    title: 'Cookie policy',
    description: 'What the current application stores in your browser and how your choice works.',
    sections: [
      {
        title: 'Essential authentication cookie',
        paragraphs: [
          'Sign-in uses the nexora.refresh HttpOnly cookie to maintain and refresh an authenticated session. It is scoped to the authentication API and uses SameSite=Strict. Production configuration enables the Secure flag. This cookie is necessary for the CRM sign-in flow.',
        ],
      },
      {
        title: 'Optional cookies',
        paragraphs: [
          'No optional analytics or advertising cookies are configured in the current public frontend. Rejecting optional cookies records your choice and does not disable essential sign-in. Accepting optional cookies records consent for this browser; it does not activate a tracker or third-party service.',
        ],
      },
      {
        title: 'Remembering your choice',
        paragraphs: [
          'Your accept or reject choice is saved in local storage on this device, not in a cookie, and is used to avoid showing the banner again. Use Cookie settings in the site footer to change your choice. Clearing this site’s browser storage will show the banner again.',
        ],
      },
      {
        title: 'Browser controls',
        paragraphs: [
          'You can manage or clear site storage using your browser settings. Clearing the essential authentication cookie or browser storage may sign you out or reset local preferences.',
        ],
      },
    ],
  },
};
