// Settings sections, each with its own page under /settings/<slug>, reached
// from the "Paramètres" group in the sidebar. Some sections combine what used
// to be separate tabs: company + warehouses, users + profile.

export type SettingsSection = 'company' | 'pdf-design' | 'users' | 'database' | 'notifications';

export const SETTINGS_SLUGS: Record<SettingsSection, string> = {
  company: 'entreprise',
  'pdf-design': 'documents',
  users: 'utilisateurs',
  database: 'sauvegardes',
  notifications: 'notifications',
};

export const DEFAULT_SETTINGS_SECTION: SettingsSection = 'company';

export const settingsPath = (section: SettingsSection) => `/settings/${SETTINGS_SLUGS[section]}`;

export const settingsSectionFromSlug = (slug: string | undefined): SettingsSection | undefined =>
  (Object.keys(SETTINGS_SLUGS) as SettingsSection[]).find((s) => SETTINGS_SLUGS[s] === slug);
