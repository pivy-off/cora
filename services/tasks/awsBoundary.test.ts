import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * Guardrail: client-facing modules must not import the AWS SDK.
 */
describe("client/server AWS boundary", () => {
  const root = path.resolve(__dirname, "../..");

  const clientPaths = [
    "lib/taskCapture.ts",
    "lib/taskRecall.ts",
    "lib/taskMemory.ts",
    "services/tasks/LocalTaskRepository.ts",
    "services/tasks/clientTaskRepository.ts",
    "services/tasks/index.ts",
    "services/orchestration/intentHandlers.ts",
    "services/orchestration/workflow.ts",
    "app/page.tsx",
  ];

  it("does not import AWS SDK from client modules", () => {
    for (const rel of clientPaths) {
      const full = path.join(root, rel);
      const src = fs.readFileSync(full, "utf8");
      expect(src, rel).not.toMatch(/@aws-sdk\//);
      expect(src, rel).not.toMatch(/DynamoDbTaskRepository/);
      expect(src, rel).not.toMatch(/from ["']aws-sdk["']/);
    }
  });

  it("keeps DynamoDB repository server-only", () => {
    const src = fs.readFileSync(
      path.join(root, "services/tasks/DynamoDbTaskRepository.ts"),
      "utf8"
    );
    expect(src).toMatch(/import ["']server-only["']/);
    expect(src).toMatch(/@aws-sdk\/client-dynamodb/);
    expect(src).toMatch(/QueryCommand/);
    expect(src).not.toMatch(/ScanCommand/);
  });

  it("does not re-export AWS config from the client barrel", () => {
    const src = fs.readFileSync(
      path.join(root, "services/tasks/index.ts"),
      "utf8"
    );
    expect(src).not.toMatch(/dynamoConfig/);
    expect(src).not.toMatch(/@aws-sdk\//);
  });

  it("keeps identity and DynamoDB config server-only", () => {
    for (const rel of [
      "services/tasks/userIdentity.ts",
      "services/tasks/dynamoConfig.ts",
    ]) {
      const src = fs.readFileSync(path.join(root, rel), "utf8");
      expect(src, rel).toMatch(/import ["']server-only["']/);
    }
  });
});
