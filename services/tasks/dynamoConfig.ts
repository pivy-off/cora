import "server-only";

import { TaskPersistenceError } from "./errors";


export type DynamoTaskConfig = {
  region: string;
  tableName: string;
};

/**
 * Validate DynamoDB task env without initializing the SDK.
 * Missing config → clear 503-style configuration error.
 */
export function getDynamoTaskConfig(): DynamoTaskConfig {
  const region = process.env.AWS_REGION?.trim();
  const tableName = process.env.CORA_TASKS_TABLE_NAME?.trim();
  const accessKey = process.env.AWS_ACCESS_KEY_ID?.trim();
  const secretKey = process.env.AWS_SECRET_ACCESS_KEY?.trim();

  const missing: string[] = [];
  if (!region) missing.push("AWS_REGION");
  if (!tableName) missing.push("CORA_TASKS_TABLE_NAME");

  // Explicit keys are optional when using the default AWS credential chain
  // (instance role, shared config). If one half of a key pair is set, both must be.
  if (accessKey && !secretKey) missing.push("AWS_SECRET_ACCESS_KEY");
  if (secretKey && !accessKey) missing.push("AWS_ACCESS_KEY_ID");

  if (missing.length > 0) {
    throw new TaskPersistenceError(
      "configuration",
      `DynamoDB tasks are not configured. Missing: ${missing.join(", ")}.`
    );
  }

  return { region: region!, tableName: tableName! };
}

export function isDynamoTaskConfigured(): boolean {
  try {
    getDynamoTaskConfig();
    return true;
  } catch {
    return false;
  }
}
