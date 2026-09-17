export type OrbVisualState = "idle" | "listening" | "thinking" | "speaking" | "done";

/** Voice session UI phase — drives conversational presence indicators */
export type VoiceSessionPhase =
  | "idle"
  | "greeting"
  | "listening"
  | "understanding"
  | "thinking"
  | "speaking"
  | "ready"
  | "fallback";

export type ConversationTurn = {
  role: "user" | "cora";
  text: string;
};

export type CoraFlowState =
  | "idle"
  | "assistant_greeting"
  | "listening_for_command"
  | "resolving_contact"
  | "confirming_contact"
  | "asking_for_email"
  | "asking_for_message"
  | "disambiguating"
  | "inferring_tone"
  | "generating_email"
  | "awaiting_confirmation"
  | "creating_draft"
  | "showing_briefing"
  | "asking_for_calendar_title"
  | "asking_for_calendar_date"
  | "asking_for_calendar_time"
  | "asking_for_calendar_duration"
  | "asking_for_calendar_attendee"
  | "awaiting_calendar_confirmation"
  | "creating_calendar_event"
  | "done"
  | "error";

export type WorkflowAction =
  | "draft_email"
  | "follow_up"
  | "reply"
  | "schedule_meeting"
  | "daily_briefing"
  | "unknown";

/** Top-level voice command routing — before workflow-specific logic */
export type TopLevelIntent =
  | "conversation"
  | "email"
  | "task_capture"
  | "daily_briefing"
  | "calendar"
  | "memory_teaching"
  | "thinking_partner"
  | "unknown";

/**
 * Email sub-intents — classified after top-level `email`.
 * READ and SUMMARIZE never enter draft mode.
 */
export type EmailIntent =
  | "email_read"
  | "email_summarize"
  | "email_reply"
  | "email_compose";

export type EmailContext = {
  messageId: string;
  threadId?: string;
  from: string;
  fromName: string;
  subject: string;
  summary: string;
  snippet?: string;
};

export type GmailMessageSummary = {
  id: string;
  threadId?: string;
  from: string;
  fromName: string;
  subject: string;
  snippet: string;
  body: string;
  date: string;
};

export type TopLevelClassification = {
  intent: TopLevelIntent;
  transcript: string;
  /** How the intent was chosen */
  source?: "ai" | "regex";
  confidence?: number;
  reasoning?: string;
  normalizedMeaning?: string;
  fallbackUsed?: boolean;
};

export type TopLevelAIClassification = {
  intent: TopLevelIntent;
  confidence: number;
  reasoning?: string;
  normalizedMeaning?: string;
  extracted?: {
    taskTitle?: string;
    recipientName?: string;
    timeframe?: string;
    emotion?: string;
    memoryFact?: string;
  };
};

export type DraftEmailIntent = {
  action: WorkflowAction;
  recipientName: string;
  tone: string;
  messageSummary: string;
  needsClarification: boolean;
  clarifyingQuestion: string | null;
  /** Linked prior interaction id from memory */
  contextInteractionId?: string | null;
  isFollowUp?: boolean;
};

export type ContactSource = "gmail" | "memory" | "mock" | "manual";

export type Contact = {
  id: string;
  name: string;
  email: string;
  source?: ContactSource;
};

export type GeneratedEmail = {
  subject: string;
  body: string;
};

export type MockDraft = {
  id: string;
  recipientName: string;
  recipientEmail: string;
  subject: string;
  body: string;
  tone: string;
  createdAt: string;
  gmailDraftId?: string;
};

export type OrbPosition = { x: number; y: number };

export type DockEdge = "left" | "right" | "top" | "bottom" | null;

export type CoraTtsProvider = "auto" | "browser" | "openai";

export type UserPreferences = {
  assistantName: string;
  userName: string;
  preferredTone: string;
  setupComplete: boolean;
  voiceEnabled: boolean;
  soundsEnabled: boolean;
  onboardingVersion: number;
  /** auto = OpenAI when configured, else best system voice */
  ttsProvider?: CoraTtsProvider;
};

export type DailyBriefingEvent = {
  title: string;
  time?: string;
};

export type DailyBriefingDeadline = {
  title: string;
  due?: string;
};

export type DailyBriefingCalendarSummary = {
  nextEvent?: { title: string; time: string };
  remainingEvents: number;
  openWindows: string[];
  conflicts: string[];
};

export type DailyBriefingData = {
  greeting: string;
  events: DailyBriefingEvent[];
  priorities: string[];
  deadlines?: DailyBriefingDeadline[];
  source: "mock" | "calendar";
  calendarSummary?: DailyBriefingCalendarSummary;
};

export type CalendarIntentStatus =
  | "awaiting_title"
  | "awaiting_date"
  | "awaiting_time"
  | "awaiting_duration"
  | "awaiting_attendee"
  | "awaiting_confirmation";

export type PendingCalendarIntent = {
  type: "calendar_create";
  status: CalendarIntentStatus;
  title?: string;
  start?: string;
  end?: string;
  timezone: string;
  attendeeName?: string;
  attendeeEmail?: string;
  location?: string;
  notes?: string;
  originalRequest: string;
};

export type CalendarClarifyKind =
  | "title"
  | "date"
  | "time"
  | "duration"
  | "attendee";

export type CalendarActionCardData = {
  title: string;
  start: string;
  end: string;
  timezone: string;
  attendeeName?: string;
  attendeeEmail?: string;
  location?: string;
  notes?: string;
};

export type TrustLevel = "low" | "medium" | "high";

export type ActionCardData = {
  recipientName: string;
  recipientEmail: string;
  subject: string;
  body: string;
  tone: string;
  contactSource: ContactSource;
  isDemoContact: boolean;
  trustLevel?: TrustLevel;
  toneInferred?: boolean;
};

/** Stored interaction for memory + context */
export type MemoryInteraction = {
  id: string;
  timestamp: string;
  action: WorkflowAction;
  recipientName: string;
  recipientEmail: string;
  tone: string;
  messageSummary: string;
  subject?: string;
  body?: string;
  wasConfirmed?: boolean;
  /** Embedding-ready text blob for future vector search */
  semanticText: string;
};

export type PreferenceMemory = {
  defaultTone: string;
  toneByRecipient: Record<string, string>;
  prefersConciseDrafts?: boolean;
  preferredGreeting?: string;
  preferredSignoff?: string;
};

export type ConversationContext = {
  interaction: MemoryInteraction | null;
  inferredTone: string;
  inferredSummary: string | null;
  confidence: "high" | "medium" | "low";
};

export type GoogleSession = {
  accessToken: string;
  refreshToken: string;
  expiryDate: number;
  email?: string;
  /** Stable Google account ID from userinfo.id (OIDC sub). Optional for legacy sessions. */
  sub?: string;
};

/** Relationship Memory — how a person relates to the user (not just contact info) */
export type RelationshipType =
  | "manager"
  | "advisor"
  | "professor"
  | "mentor"
  | "friend"
  | "family"
  | "coworker"
  | "client"
  | "recruiter"
  | "supervisor"
  | "other";

export type RelationshipImportance = "low" | "medium" | "high";

export type RelationshipRecord = {
  id: string;
  name: string;
  email?: string;
  relationshipType: RelationshipType;
  organization?: string;
  role?: string;
  notes?: string;
  importance: RelationshipImportance;
  interactionCount: number;
  lastInteractionAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type RelationshipMemoryStore = {
  version: 1;
  relationships: RelationshipRecord[];
};

/** Enriched relationship info for resolution and future voice prompts */
export type ResolvedRelationship = {
  id: string;
  name: string;
  email?: string;
  relationshipType: RelationshipType;
  role?: string;
  organization?: string;
  importance: RelationshipImportance;
  summary: string;
};

export type RelationshipResolutionResult =
  | { status: "found"; relationship: ResolvedRelationship }
  | { status: "ambiguous"; candidates: ResolvedRelationship[]; query: string }
  | { status: "not_found"; query: string };

export type LearnRelationshipInput = {
  name?: string;
  email?: string;
  relationshipType?: RelationshipType;
  organization?: string;
  role?: string;
  notes?: string;
  importance?: RelationshipImportance;
};

export type SaveRelationshipInput = {
  name: string;
  email?: string;
  relationshipType?: RelationshipType;
  organization?: string;
  role?: string;
  notes?: string;
  importance?: RelationshipImportance;
};

/** Task Capture Memory — actionable thoughts, not a task manager UI */
export type TaskCategory =
  | "school"
  | "research"
  | "career"
  | "relationship"
  | "health"
  | "personal"
  | "finance"
  | "cora"
  | "other";

export type TaskStatus = "open" | "completed" | "archived";

export type TaskPriority = "low" | "medium" | "high";

export type TaskSource = "voice" | "text" | "assistant";

export type TaskRecord = {
  id: string;
  title: string;
  description?: string;
  category: TaskCategory;
  status: TaskStatus;
  priority: TaskPriority;
  createdAt: string;
  dueAt?: string;
  reminderAt?: string;
  completedAt?: string;
  source: TaskSource;
  lastMentionedAt?: string;
};

export type TaskMemoryStore = {
  version: 1;
  tasks: TaskRecord[];
};

export type CreateTaskInput = {
  title: string;
  description?: string;
  category?: TaskCategory;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueAt?: string;
  reminderAt?: string;
  source?: TaskSource;
};

export type UpdateTaskInput = Partial<
  Omit<TaskRecord, "id" | "createdAt">
>;

export type TaskCaptureResult = {
  task: TaskRecord;
  created: boolean;
  /** Set when an existing open task was matched and touched */
  matchedExisting?: boolean;
};

export type BriefingTaskSummary = {
  todaysPriorities: TaskRecord[];
  overdue: TaskRecord[];
  upcomingReminders: TaskRecord[];
};

export type ClarifyKind = "message" | "email" | "yes_no";

export type WorkflowResult =
  | {
      type: "clarify";
      question: string;
      intent: DraftEmailIntent;
      clarifyKind?: ClarifyKind;
      pendingContact?: Contact;
    }
  | { type: "disambiguate"; question: string; candidates: Contact[]; intent: DraftEmailIntent }
  | { type: "error"; message: string }
  | { type: "action_card"; card: ActionCardData; intent: DraftEmailIntent }
  | { type: "daily_briefing"; briefing: DailyBriefingData; intent: DraftEmailIntent }
  | { type: "email_insight"; message: string; context: EmailContext }
  | {
      type: "calendar_clarify";
      question: string;
      intent: PendingCalendarIntent;
      clarifyKind: CalendarClarifyKind;
    }
  | {
      type: "calendar_action_card";
      card: CalendarActionCardData;
      intent: PendingCalendarIntent;
    }
  | { type: "speak"; message: string };
