export type AdminTabId =
  | 'dashboards'
  | 'users'
  | 'subscriptions'
  | 'reports'
  | 'townhall'
  | 'blogs'
  | 'newsletter'
  | 'staff'
  | 'logs'
  | 'settings';

export type AdminFeaturePermission = AdminTabId;

export interface AdminFeatureDefinition {
  id: AdminFeaturePermission;
  label: string;
  shortLabel: string;
  description: string;
  group: 'management' | 'system';
  fullAdminOnly?: boolean;
}

export const ADMIN_FEATURES: AdminFeatureDefinition[] = [
  {
    id: 'dashboards',
    label: 'Overview',
    shortLabel: 'Overview',
    description: 'Platform KPIs, growth charts, and recent activity feed.',
    group: 'management',
  },
  {
    id: 'users',
    label: 'Users',
    shortLabel: 'Users',
    description: 'Browse user directory, inspect profiles, and activate or deactivate accounts.',
    group: 'management',
  },
  {
    id: 'subscriptions',
    label: 'Transaction History',
    shortLabel: 'Transactions',
    description: 'View Pro subscription ledger, receipts, and revenue breakdown.',
    group: 'management',
  },
  {
    id: 'reports',
    label: 'Reports & Safety',
    shortLabel: 'Safety',
    description: 'Review moderation queue, inspect flagged content, and resolve reports.',
    group: 'management',
  },
  {
    id: 'townhall',
    label: 'Town Hall Boards',
    shortLabel: 'Town Hall',
    description: 'Create, update, and manage Town Hall live boards and schedules.',
    group: 'management',
  },
  {
    id: 'blogs',
    label: 'Blog & Editorial',
    shortLabel: 'Editorial',
    description: 'Draft, publish, edit, and organize ConnectUp editorial posts.',
    group: 'management',
  },
  {
    id: 'newsletter',
    label: 'Newsletter',
    shortLabel: 'Newsletter',
    description: 'Compose, preview, and send email newsletters and manage subscribers.',
    group: 'management',
  },
  {
    id: 'staff',
    label: 'Staff & Access',
    shortLabel: 'Staff',
    description: 'Add staff members and assign which console features they can open.',
    group: 'system',
    fullAdminOnly: true,
  },
  {
    id: 'logs',
    label: 'Audit Logs',
    shortLabel: 'Audit Logs',
    description: 'Inspect administrator and staff action history.',
    group: 'system',
  },
  {
    id: 'settings',
    label: 'Console Settings',
    shortLabel: 'Settings',
    description: 'View console appearance and workspace configuration.',
    group: 'system',
  },
];

export const ALL_ADMIN_PERMISSIONS: AdminFeaturePermission[] = ADMIN_FEATURES.map((f) => f.id);

export const STAFF_ASSIGNABLE_PERMISSIONS: AdminFeaturePermission[] = ADMIN_FEATURES
  .filter((f) => !f.fullAdminOnly)
  .map((f) => f.id);

export interface StaffRolePreset {
  id: string;
  label: string;
  title: string;
  description: string;
  permissions: AdminFeaturePermission[];
}

export const STAFF_ROLE_PRESETS: StaffRolePreset[] = [
  {
    id: 'support',
    label: 'Support Specialist',
    title: 'Support Specialist',
    description: 'Handle member inquiries and account status updates.',
    permissions: ['dashboards', 'users'],
  },
  {
    id: 'trust_safety',
    label: 'Trust & Safety',
    title: 'Trust & Safety Lead',
    description: 'Moderate reports, review flagged accounts, and keep the community safe.',
    permissions: ['dashboards', 'reports', 'users'],
  },
  {
    id: 'editorial',
    label: 'Content Editor',
    title: 'Content Editor',
    description: 'Publish blog posts, send newsletters, and schedule Town Hall boards.',
    permissions: ['dashboards', 'blogs', 'newsletter', 'townhall'],
  },
  {
    id: 'finance',
    label: 'Finance Analyst',
    title: 'Finance Analyst',
    description: 'Monitor transaction ledger, revenue metrics, and audit logs.',
    permissions: ['dashboards', 'subscriptions', 'logs'],
  },
  {
    id: 'operations',
    label: 'Operations Lead',
    title: 'Operations Lead',
    description: 'Broad operational access across community, content, newsletters, and logs.',
    permissions: ['dashboards', 'users', 'reports', 'townhall', 'blogs', 'newsletter', 'logs'],
  },
];

export interface AdminAccessState {
  isAdmin: boolean;
  isStaff: boolean;
  staffTitle: string | null;
  permissions: AdminFeaturePermission[];
}

export const EMPTY_ADMIN_ACCESS: AdminAccessState = {
  isAdmin: false,
  isStaff: false,
  staffTitle: null,
  permissions: [],
};

export const FULL_ADMIN_ACCESS: AdminAccessState = {
  isAdmin: true,
  isStaff: false,
  staffTitle: 'Administrator',
  permissions: ALL_ADMIN_PERMISSIONS,
};

export function sanitizeAdminPermissions(input: unknown): AdminFeaturePermission[] {
  if (!Array.isArray(input)) return [];
  const allowed = new Set<string>(ALL_ADMIN_PERMISSIONS);
  const seen = new Set<AdminFeaturePermission>();
  for (const item of input) {
    const key = String(item || '').trim().toLowerCase();
    if (allowed.has(key)) {
      seen.add(key as AdminFeaturePermission);
    }
  }
  return Array.from(seen);
}

export function canAccessAdminFeature(
  access: AdminAccessState | null | undefined,
  feature: AdminTabId
): boolean {
  if (!access) return false;
  if (access.isAdmin) return true;
  if (!access.isStaff) return false;
  return access.permissions.includes(feature);
}

export function getFeatureDefinition(id: AdminTabId): AdminFeatureDefinition {
  return ADMIN_FEATURES.find((f) => f.id === id) || ADMIN_FEATURES[0];
}
