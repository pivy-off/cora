/**
 * Gmail service facade — implementation in services/gmail/
 * @see README_GMAIL_SETUP.md for OAuth setup
 */
export {
  createDraft,
  getRecentContacts,
  getGmailAuthStatus,
  type CreateDraftInput,
  type CreateDraftResult,
} from "@/services/gmail";

export {
  authenticateGoogle,
  refreshTokenIfNeeded,
  isGoogleConfigured,
} from "@/services/google/oauth";
