/**
 * Contact Memory — canonical local-first store for people Cora knows.
 *
 * Future memory layers (relationship, tone, habit, preference) should live
 * alongside this module under lib/memory/ or lib/*Memory/ with the same
 * pattern: types + storage + helpers, keyed by contact id.
 */

export type {
  ContactMemory,
  ContactMemoryRecord,
  ContactMemorySource,
  ContactMemoryStoreV2,
  ContactMatchResult,
  ExternalContactCandidate,
  RelationshipType,
  SaveContactInput,
  UpdateContactInput,
} from "./types";

export {
  RELATIONSHIP_LABELS,
  RELATIONSHIP_TYPES,
} from "./types";

export {
  CONFIRMED_USER_CONFIDENCE,
  FUZZY_INFERRED_CONFIDENCE,
  SOURCE_BASE_CONFIDENCE,
  USAGE_CONFIDENCE_BOOST_CAP,
  USAGE_CONFIDENCE_BOOST_PER_USE,
  baseConfidenceForSource,
  clampConfidence,
  computeContactConfidence,
  updateContactConfidence,
} from "./confidence";

export {
  CONTACT_MEMORY_MAX_ENTRIES,
  CONTACT_MEMORY_STORAGE_KEY,
  loadAllContacts,
  loadContactMemoryStore,
  persistContactMemoryStore,
} from "./storage";

export {
  deleteContact,
  incrementContactUsage,
  incrementContactUsageByEmail,
  normalizeAliases,
  saveConfirmedContact,
  saveContact,
  updateContact,
  updateContactEmail,
} from "./crud";

export {
  contactMemoryToContact,
  findBestContactMatch,
  findConfirmedContact,
  getAllConfirmedContacts,
  getContactByEmail,
  getContactByName,
  searchConfirmedContacts,
  searchContactsByAlias,
  searchContactsByEmailFragment,
  searchContactsByName,
} from "./search";

export {
  MERGE_SOURCE_PRIORITY,
  buildMergedContactIndex,
  confidenceForExternalSource,
  contactsMatch,
  createFuzzyContactCandidate,
  dedupeContacts,
  mergeContactPair,
  mergeExternalContacts,
  mergePriority,
} from "./merge";

export type { MergeMatchSignal } from "./merge";
