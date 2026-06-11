/** Shared email validation for client + server */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DEMO_DOMAINS = new Set([
  "example.com",
  "example.org",
  "example.net",
  "test.com",
  "localhost",
]);

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export function isDemoEmail(email: string): boolean {
  const trimmed = email.trim().toLowerCase();
  const domain = trimmed.split("@")[1];
  if (!domain) return true;
  if (DEMO_DOMAINS.has(domain)) return true;
  if (domain.endsWith(".example.com")) return true;
  return false;
}

export function isRealRecipientEmail(email: string): boolean {
  return isValidEmail(email) && !isDemoEmail(email);
}
