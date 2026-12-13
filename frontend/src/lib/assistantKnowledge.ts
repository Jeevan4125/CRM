import { crmRoutes } from '../crmRoutes';
import { publicFaqs, publicInfoPages, publicLegalPages } from '../components/publicSiteContent';
import { publicFeatures, publicModules } from '../components/publicProductContent';

type KnowledgeArticle = {
  title: string;
  content: string;
  keywords: string;
  href?: string;
};

export type AssistantAnswer = {
  text: string;
  source?: string;
  href?: string;
};

const moduleLinks: Record<string, string> = {
  dashboard: '/dashboard',
  leads: '/crm/leads',
  contacts: '/crm/contacts',
  companies: '/crm/companies',
  deals: '/crm/deals',
  pipeline: '/crm/pipeline',
  tasks: '/activities/tasks',
  calendar: '/activities/calendar',
  meetings: '/crm/meetings',
  calls: '/activities/calls',
  products: '/sales/products',
  quotes: '/sales/quotes',
  invoices: '/sales/invoices',
  payments: '/sales/payments',
  tickets: '/support/tickets',
  campaigns: '/marketing/campaigns',
  reports: '/reports',
  settings: '/settings/profile',
};

const crmGuides: KnowledgeArticle[] = [
  {
    title: 'What is a CRM?',
    content: 'CRM stands for customer relationship management. A CRM helps a business organize customer information, track interactions, and coordinate sales and follow-up work in one place.',
    keywords: 'crm definition customer relationship management meaning',
    href: '/#features',
  },
  {
    title: 'CRM features and capabilities',
    content: 'Enzo CRM brings lead, contact, and company management together with deals and pipeline tracking, tasks and activities, calls and meetings, email communication, workflow automation, reports and dashboards, role-based access, and team collaboration.',
    keywords: 'feature features capability capabilities overview include includes',
    href: '/#features',
  },
  {
    title: 'CRM modules overview',
    content: 'Available CRM areas include leads, contacts, companies, deals, tasks, calendar, calls, meetings, products, quotes, invoices, payments, tickets, campaigns, reports, and dashboards. Sales orders and purchase orders are marked as planned and are not currently enabled.',
    keywords: 'module modules area workspace functionality',
    href: '/#modules',
  },
  {
    title: 'Enzo CRM pricing and plans',
    content: 'The current public website does not list subscription prices or plan limits. Contact the Enzo CRM service operator or your workspace administrator for pricing information.',
    keywords: 'pricing price plan subscription cost billing monthly annual free trial',
    href: '/',
  },
  {
    title: 'Email and third-party integrations',
    content: 'The website describes email communication as part of the CRM workflow but does not publish a supported third-party email provider or integration list. Ask the service operator which integrations are enabled for your deployment.',
    keywords: 'integration integrations provider providers gmail outlook email mail connection API',
    href: '/#features',
  },
  {
    title: 'AI assistant coverage',
    content: 'This help assistant searches published Enzo CRM website and module documentation locally. No generative AI provider is configured, so it can only answer from the indexed guides; it cannot reliably answer unrelated open-ended questions or inspect live workspace records.',
    keywords: 'AI artificial intelligence model assistant chatbot generative provider OpenAI Gemini',
    href: '/resources/faq',
  },
  {
    title: 'Customer journey overview',
    content: 'The website describes a four-step customer journey: capture a lead, connect contacts and companies, coordinate assigned activities and follow-ups, then review the pipeline and reports.',
    keywords: 'customer journey process capture connect coordinate review steps',
    href: '/#solutions',
  },
  {
    title: 'Workflow automation overview',
    content: 'Configured workflow rules can help assign leads, create follow-up tasks, respond to deal-stage changes, send email notifications, and track service expectations. People remain responsible for customer decisions and conversations.',
    keywords: 'automation workflow rule assignment scoring reminder SLA notification trigger',
    href: '/resources/automation',
  },
  {
    title: 'Dashboard preview data',
    content: 'The public homepage dashboard preview uses illustrative sample figures and activity; it is not live customer or workspace data. Signed-in dashboard metrics reflect available workspace records within the user’s permissions.',
    keywords: 'sample preview demonstration fake illustrative real data dashboard metrics',
    href: '/resources/analytics',
  },
  {
    title: 'Example pipeline stages',
    content: 'The public website shows an illustrative pipeline with New Lead, Qualified, Proposal, Negotiation, Won, and Lost stages. The preview is an example; use your workspace pipeline to see its configured stages and records.',
    keywords: 'pipeline stage new lead qualified proposal negotiation won lost example',
    href: '/resources/analytics',
  },
  {
    title: 'Published customer quotes',
    content: 'The homepage labels its customer perspectives as demonstration quotes, not verified customer testimonials.',
    keywords: 'testimonial review customer quote verified demonstration',
    href: '/',
  },
  {
    title: 'Create a lead',
    content: 'Open Leads from the CRM navigation and choose Create Lead. Add the prospect’s name and contact details, set the status and owner, then save the record.',
    keywords: 'prospect enquiry new add person sales create capture',
    href: '/crm/leads',
  },
  {
    title: 'Create and manage contacts',
    content: 'Open Contacts to find customer people. Use Create Contact to add someone, then connect the contact to a company or deal where appropriate.',
    keywords: 'people customer person create add edit relationship',
    href: '/crm/contacts',
  },
  {
    title: 'Create a company or account',
    content: 'Open Companies to manage organization records. Company records can include contact and ownership details and connect to related customer work.',
    keywords: 'accounts organization business company create add customer',
    href: '/crm/companies',
  },
  {
    title: 'Create a deal and update its stage',
    content: 'Open Deals to create an opportunity with its amount, customer, stage, expected close date, and owner. Use Pipeline to review opportunities by stage.',
    keywords: 'opportunity sale revenue forecast value close status stage pipeline',
    href: '/crm/deals',
  },
  {
    title: 'Assign follow-up tasks',
    content: 'Open Tasks to create follow-up work. Tasks support an assignee, due date, priority, and status so the next action has a clear owner.',
    keywords: 'reminder followup activity assign owner due date priority status to do',
    href: '/activities/tasks',
  },
  {
    title: 'Schedule meetings and calls',
    content: 'Use Calendar or Meetings to organize conversations with their time, participants, and status. Calls can record the contact, date, duration, outcome, and owner.',
    keywords: 'appointment schedule event calendar call phone conversation meeting',
    href: '/activities/calendar',
  },
  {
    title: 'Find reports and dashboards',
    content: 'Open Reports for saved report summaries and use the Dashboard for current workspace metrics. What you can view depends on your role and record access.',
    keywords: 'analytics metrics charts data activity dashboard report export',
    href: '/reports',
  },
  {
    title: 'Import CRM records',
    content: 'Open Import Center from the CRM navigation to bring supported spreadsheet data into the workspace. Review the field mapping and validation results before completing an import.',
    keywords: 'spreadsheet csv excel upload import data migration',
    href: '/import-center',
  },
  {
    title: 'Manage roles and permissions',
    content: 'Workspace settings control roles, actions, and record visibility. Access is enforced by the backend; ask your workspace administrator to change permissions.',
    keywords: 'security access user team manager employee role permission visibility administrator',
    href: '/settings/profile',
  },
  {
    title: 'Manage products, quotes, invoices, and payments',
    content: 'Use Products for item and pricing information, Quotes for customer proposals, Invoices for billing records, and Payments for payment status and methods.',
    keywords: 'catalog pricing quote quotation proposal bill billing payment finance',
    href: '/sales/products',
  },
  {
    title: 'Manage support tickets and campaigns',
    content: 'Use Tickets to track customer issues by subject, priority, status, and assignee. Use Campaigns to organize marketing activity and performance.',
    keywords: 'customer support help issue service marketing outreach campaign',
    href: '/support/tickets',
  },
  {
    title: 'Understand planned order modules',
    content: 'Sales orders and purchase orders are marked as planned on the public site; they are not currently enabled as CRM modules.',
    keywords: 'sales order purchase supplier planned unavailable feature',
    href: '/',
  },
  {
    title: 'Account access and sign-in',
    content: 'Choose Get started to create a workspace and select Employee or Manager. To join an existing workspace, use its invitation link so the assigned role is applied. Contact your workspace administrator if you cannot sign in or need access changed.',
    keywords: 'login sign in register signup account password invite invitation access',
    href: '/resources/faq',
  },
];

const publicArticles: KnowledgeArticle[] = [
  ...publicFaqs.map(({ question, answer }) => ({
    title: question,
    content: answer,
    keywords: `${question} ${answer}`,
    href: '/resources/faq',
  })),
  ...Object.entries(publicInfoPages).flatMap(([href, page]) => [
    {
      title: page.title,
      content: `${page.description} ${page.summary}`,
      keywords: `${page.category} ${page.title}`,
      href,
    },
    ...page.points.map((point) => ({
      title: point.title,
      content: point.description,
      keywords: `${page.title} ${point.title} ${point.description}`,
      href,
    })),
  ]),
  ...Object.entries(publicLegalPages).flatMap(([href, page]) => [
    {
      title: page.title,
      content: page.description,
      keywords: page.title,
      href,
    },
    ...page.sections.map((section) => ({
      title: section.title,
      content: [...section.paragraphs, ...(section.bullets ?? [])].join(' '),
      keywords: `${page.title} ${section.title}`,
      href,
    })),
  ]),
  ...publicFeatures.map((feature) => ({
    title: feature.title,
    content: feature.description,
    keywords: `${feature.title} CRM feature`,
    href: '/#features',
  })),
  ...publicModules.map((module) => ({
    title: module.title,
    content: module.planned ? `${module.description} This module is planned and is not currently enabled.` : module.description,
    keywords: `${module.title} ${module.description}`,
    href: '/#modules',
  })),
];

const appArticles: KnowledgeArticle[] = Object.entries(crmRoutes).map(([key, route]) => ({
  title: route.title,
  content: `The ${route.title} workspace includes ${route.columns.map((column) => column.label.toLowerCase()).join(', ')}.`,
  keywords: `${key} ${route.title} ${route.module} CRM workspace`,
  href: moduleLinks[key] ?? '/dashboard',
}));

const knowledgeBase = [...crmGuides, ...publicArticles, ...appArticles];
const ignoredWords = new Set([
  'a', 'about', 'an', 'and', 'are', 'can', 'could', 'do', 'does', 'for', 'from', 'help', 'how', 'i',
  'in', 'is', 'it', 'me', 'my', 'of', 'on', 'please', 'tell', 'that', 'the', 'this', 'to', 'what',
  'when', 'where', 'which', 'who', 'with', 'would', 'you', 'your', 'include', 'includes',
  'enzo',
]);

const synonyms: Record<string, string[]> = {
  prospect: ['lead'],
  prospects: ['lead'],
  opportunity: ['deal'],
  opportunities: ['deal'],
  client: ['customer', 'contact'],
  clients: ['customer', 'contact'],
  reminder: ['task', 'followup'],
  reminders: ['task', 'followup'],
  followups: ['task', 'activity'],
  appointment: ['meeting', 'calendar'],
  appointments: ['meeting', 'calendar'],
  quote: ['quotation', 'proposal'],
  quotations: ['quote'],
  bill: ['invoice'],
  billing: ['invoice'],
  spreadsheet: ['import'],
  upload: ['import'],
  analytics: ['report', 'dashboard'],
  chart: ['report', 'dashboard'],
  permission: ['role', 'access'],
  permissions: ['role', 'access'],
  login: ['signin', 'account'],
  password: ['signin', 'account'],
  bug: ['ticket', 'support'],
  issue: ['ticket', 'support'],
};

function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 1 && !ignoredWords.has(word));
}

export function findAssistantAnswer(question: string): AssistantAnswer {
  const normalized = question.trim().toLowerCase();
  if (/^(hi|hello|hey|good morning|good afternoon|good evening)[!. ]*$/.test(normalized)) {
    return {
      text: 'Hello! I can help with Enzo CRM features, modules, account setup, access, reports, and policies. What would you like to know?',
    };
  }
  if (/^(thanks|thank you|thx)[!. ]*$/.test(normalized)) {
    return { text: 'You’re welcome. Ask me if you need help finding another Enzo CRM feature or guide.' };
  }
  const asksForLiveWorkspaceData =
    /\b(my|our|workspace|today|currently|current|latest|right now|this month)\b/.test(normalized)
    && /\b(revenue|sales|leads|contacts|companies|customers|deals|opportunities|tasks|activities|records|pipeline|payments|invoices|tickets)\b/.test(normalized);
  if (asksForLiveWorkspaceData) {
    return {
      text: 'I can explain how to use Enzo CRM, but I can’t view live workspace records, customer details, or current business metrics in this help chat. Sign in and open the relevant CRM module or dashboard to see information allowed by your role.',
      source: 'Workspace data access',
      href: '/dashboard',
    };
  }

  const queryTerms = new Set(tokenize(question));
  for (const term of [...queryTerms]) {
    for (const synonym of synonyms[term] ?? []) queryTerms.add(synonym);
  }
  if (queryTerms.size === 0) {
    return {
      text: 'Please ask a question about Enzo CRM features, records, account setup, access, or policies.',
    };
  }

  const matches = knowledgeBase
    .map((article) => {
      const titleTerms = new Set(tokenize(article.title));
      const keywordTerms = new Set(tokenize(article.keywords));
      const contentTerms = new Set(tokenize(article.content));
      let score = 0;
      let matchedTerms = 0;

      for (const term of queryTerms) {
        if (titleTerms.has(term)) {
          score += 4;
          matchedTerms += 1;
        } else if (keywordTerms.has(term)) {
          score += 2.5;
          matchedTerms += 1;
        } else if (contentTerms.has(term)) {
          score += 1;
          matchedTerms += 1;
        }
      }

      return { article, score, matchedTerms };
    })
    .filter((match) => match.score >= 2.5 && match.matchedTerms >= (queryTerms.size >= 4 ? 2 : 1))
    .sort((left, right) => right.score - left.score || right.matchedTerms - left.matchedTerms);

  const best = matches[0];
  if (!best) {
    return {
      text: 'I couldn’t find a reliable answer in the Enzo CRM guides. I can help with features, CRM modules, account setup, roles and access, reports, automation, and the published privacy or cookie information. Try rephrasing your question. I don’t have access to live workspace records.',
      source: 'Enzo CRM help',
      href: '/resources/faq',
    };
  }

  return {
    text: best.article.content,
    source: best.article.title,
    href: best.article.href,
  };
}
