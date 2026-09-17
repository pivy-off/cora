# AWS DynamoDB Task Persistence (Phase 1)

## Why this exists

Cora previously stored tasks only in browser `localStorage` (`cora_task_memory`).
That worked for demo mode, but:

- Tasks did not sync across devices
- Server code could not read them
- Authenticated users had no durable cloud store

Phase 1 adds a **repository boundary** and a **DynamoDB implementation** behind
authenticated API routes, while keeping demo mode fully local.

## Client / server boundary

| Layer | Runs where | May touch AWS? |
|-------|------------|----------------|
| `lib/taskCapture.ts` (parse title/timing/category) | Browser | No |
| `lib/taskRecall.ts` | Browser | No |
| `LocalTaskRepository` | Browser | No |
| `clientTaskRepository` / `ApiTaskRepository` | Browser → `/api/tasks` | No |
| `app/api/tasks/*` | Server | Indirectly |
| `DynamoDbTaskRepository` | Server only | Yes |
| `userIdentity.ts` / `dynamoConfig.ts` | Server only | Config only |

AWS credentials and the AWS SDK **must never** appear in client bundles.
Use server env vars only — never `NEXT_PUBLIC_*` for secrets.

## Why DynamoDB (and why not RDS yet)

DynamoDB fits the current product:

- Access pattern is “all tasks for one user”
- Simple key-value + query by partition
- No joins, no relational reporting yet
- Serverless-friendly with Next.js API routes

RDS was deferred because it adds connection pooling, migrations, and
operational cost before the product needs relational queries.

## Key design

| Key | Attribute | Example |
|-----|-----------|---------|
| Partition key | `userId` | `google:1082…` |
| Sort key | `taskId` | `tk_1722…_ab12c` |

Item attributes mirror `TaskRecord` plus `userId` / `taskId`.
API responses return `TaskRecord` only (no internal key leakage required beyond `id`).

### Identity

Preferred:

```text
google:<Google userinfo.id>
```

Temporary fallback for legacy sessions without `sub`:

```text
google-email:<normalized email>
```

Rules:

- Derive identity only from the verified Google session cookie
- Never accept `userId` from the client body
- Demo / unauthenticated users never write to DynamoDB

## Query vs Scan

Listing uses **Query** on `userId = :userId`.

Never use **Scan** for per-user lists — Scan reads the whole table,
costs more, and risks cross-user data exposure patterns.

## Repository pattern

```text
TaskRepository
 ├── LocalTaskRepository   → localStorage (demo)
 └── DynamoDbTaskRepository → DynamoDB (authenticated, server)
```

Client facade:

- `gmailConnected === false` → Local
- `gmailConnected === true` → `ApiTaskRepository` → `/api/tasks` → DynamoDB

## Demo vs authenticated

| Mode | Persistence | Briefing tasks |
|------|-------------|----------------|
| Demo / no Google | localStorage | Local only |
| Google connected | DynamoDB via API | Cloud only |

**Do not silently merge local and cloud tasks.**
**Do not fall back to localStorage when cloud save fails** (including 401).
Existing local tasks remain local until a future migration phase.

## Failure behavior

- Parsing failure → “I missed that — say it again?”
- Storage / network / auth / AWS configuration failure after successful parse →
  “I understood the task, but I couldn't save it. Try again in a moment.”
- Cora does **not** say “Got it” until persistence succeeds
- Missing `AWS_REGION` or `CORA_TASKS_TABLE_NAME` → API **503** with a clear configuration message
- Access keys are optional when the default AWS credential provider chain is available

## IAM least privilege

When you create the IAM user/role, grant only:

- `dynamodb:GetItem`
- `dynamodb:PutItem`
- `dynamodb:UpdateItem`
- `dynamodb:DeleteItem`
- `dynamodb:Query`

Scoped to the single tasks table ARN. No `Scan`, no other tables.

## Environment variables

```bash
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=          # optional if using default credential chain
AWS_SECRET_ACCESS_KEY=      # optional if using default credential chain
CORA_TASKS_TABLE_NAME=cora-tasks
```

Never use `NEXT_PUBLIC_AWS_*`. Credentials must stay server-only.

Placeholders live in `.env.example` / `.env.local.example`.
Never commit real credentials.

## Local setup (after AWS account is active)

1. Create a DynamoDB table (see Console steps below)
2. Create an IAM user/role with the actions above
3. Copy keys into `.env.local` (server-only vars)
4. Restart the Next.js server
5. Connect Google in the app (reconnect if session lacks `sub`)
6. Say: “Remind me to submit my Apple application tonight.”
7. Confirm via `GET /api/tasks` (browser network tab or curl with session cookie)

Without these vars, demo mode still works; cloud routes return **503** with a
clear configuration message.

## Manual AWS Console steps (not automated in Phase 1)

1. Open DynamoDB → Create table
2. Table name: `cora-tasks` (or match `CORA_TASKS_TABLE_NAME`)
3. Partition key: `userId` (String)
4. Sort key: `taskId` (String)
5. On-demand capacity is fine for MVP
6. IAM → user or role → attach inline policy with Get/Put/Update/Delete/Query on that table
7. If using access keys locally: create access key → paste into `.env.local`
8. Reconnect Google in Cora so `sub` is stored on the session

## Migration limitations

Phase 1 does **not**:

- Upload existing `cora_task_memory` items to DynamoDB
- Merge local + cloud
- Run reminders via EventBridge / Lambda
- Provide a task manager UI

## Interview questions (model answers)

1. **Why not put the AWS SDK in the browser?**  
   Credentials would ship to every user; anyone could read/write the table.

2. **Why Query instead of Scan?**  
   Query reads one partition (one user). Scan reads the whole table.

3. **What is the partition key?**  
   A server-derived `userId` from Google `sub` (or email fallback), never from the client.

4. **How does demo mode still work without AWS?**  
   Unauthenticated traffic uses `LocalTaskRepository` / localStorage only.

5. **When does Cora say “Got it”?**  
   Only after the repository create/update succeeds — never on parse alone.
