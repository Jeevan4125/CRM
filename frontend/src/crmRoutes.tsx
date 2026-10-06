import type { Column } from './components/DataTable';

const makeColumns = (keys: string[]): Column<Record<string, any>>[] =>
  keys.map((key) => ({
    key,
    label: key
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (char) => char.toUpperCase()),
  }));

export const crmRoutes = {
  dashboard: {
    title: 'Dashboard',
    module: 'dashboard',
    columns: [
      { key: 'label', label: 'Metric' },
      { key: 'value', label: 'Value' },
      { key: 'delta', label: 'Change' },
    ],
  },
  leads: {
    title: 'Leads',
    module: 'leads',
    columns: makeColumns(['name', 'company', 'email', 'phone', 'status', 'value', 'owner']),
  },
  contacts: {
    title: 'Contacts',
    module: 'contacts',
    columns: makeColumns(['name', 'title', 'company', 'companyId', 'email', 'phone', 'status']),
  },
  companies: {
    title: 'Companies',
    module: 'companies',
    columns: makeColumns(['name', 'website', 'industry', 'employees', 'annualRevenue', 'phone', 'email', 'address', 'city', 'state', 'country', 'postalCode', 'owner', 'status', 'description']),
  },
  deals: {
    title: 'Deals',
    module: 'deals',
    columns: makeColumns(['name', 'amount', 'currency', 'companyId', 'contactId', 'stage', 'probability', 'expectedCloseDate', 'owner', 'status', 'source', 'description']),
  },
  pipeline: {
    title: 'Pipeline',
    module: 'deals',
    columns: makeColumns(['name', 'amount', 'stage', 'probability', 'expectedCloseDate', 'status']),
  },
  tasks: {
    title: 'Tasks',
    module: 'tasks',
    columns: makeColumns(['title', 'assignee', 'dueDate', 'priority', 'status']),
  },
  calendar: {
    title: 'Calendar',
    module: 'tasks',
    columns: makeColumns(['title', 'assignee', 'dueDate', 'status']),
  },
  meetings: {
    title: 'Meetings',
    module: 'meetings',
    columns: makeColumns(['title', 'startDateTime', 'endDateTime', 'location', 'organizer', 'status']),
  },
  calls: {
    title: 'Calls',
    module: 'calls',
    columns: makeColumns(['contact', 'date', 'duration', 'outcome', 'owner']),
  },
  products: {
    title: 'Products',
    module: 'products',
    columns: makeColumns(['name', 'category', 'price', 'inventory', 'status']),
  },
  quotes: {
    title: 'Quotes',
    module: 'quotes',
    columns: makeColumns(['customer', 'total', 'status', 'validUntil', 'owner']),
  },
  invoices: {
    title: 'Invoices',
    module: 'invoices',
    columns: makeColumns(['customer', 'total', 'status', 'dueDate', 'owner']),
  },
  payments: {
    title: 'Payments',
    module: 'payments',
    columns: makeColumns(['customer', 'amount', 'method', 'date', 'status']),
  },
  tickets: {
    title: 'Tickets',
    module: 'tickets',
    columns: makeColumns(['subject', 'customer', 'priority', 'status', 'assignee']),
  },
  campaigns: {
    title: 'Campaigns',
    module: 'campaigns',
    columns: makeColumns(['name', 'status', 'budget', 'owner', 'performance']),
  },
  reports: {
    title: 'Reports',
    module: 'reports',
    columns: makeColumns(['title', 'type', 'updatedAt', 'owner']),
  },
  settings: {
    title: 'Settings',
    module: 'settings',
    columns: makeColumns(['name', 'category', 'status']),
  },
};
