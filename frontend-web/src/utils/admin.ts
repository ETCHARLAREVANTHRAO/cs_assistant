const configuredAdmins: string = import.meta.env?.VITE_ADMIN_EMAILS ?? '';

export const ADMIN_EMAILS = new Set([
  'etcherlarevanthrao9402@gmail.com',
  'etcharlarevanthrao9402@gmail.com',
  'revrao9550@gmail.com',
  ...configuredAdmins.split(',').map((email) => email.trim().toLowerCase()).filter(Boolean),
]);

export function isUserAdmin(email?: string | null): boolean {
  return Boolean(email && ADMIN_EMAILS.has(email.trim().toLowerCase()));
}

