/**
 * Safe JSON parsing for client fetch calls.
 * Prevents "Unexpected token '<'" when the dev server returns HTML error pages.
 */

export class FetchJsonError extends Error {
  readonly status: number;
  readonly snippet?: string;

  constructor(message: string, status: number, snippet?: string) {
    super(message);
    this.name = "FetchJsonError";
    this.status = status;
    this.snippet = snippet;
  }
}

function isJsonContentType(contentType: string): boolean {
  return contentType.includes("application/json") || contentType.includes("+json");
}

export async function parseJsonResponse<T>(res: Response): Promise<T> {
  const contentType = res.headers.get("content-type") ?? "";
  const text = await res.text();

  if (!text.trim()) {
    if (!res.ok) {
      throw new FetchJsonError(`Request failed (${res.status})`, res.status);
    }
    return {} as T;
  }

  const trimmed = text.trimStart();
  if (
    (!isJsonContentType(contentType) && trimmed.startsWith("<")) ||
    trimmed.startsWith("<!DOCTYPE")
  ) {
    throw new FetchJsonError(
      res.ok
        ? "Server returned HTML instead of JSON. Restart the dev server: kill port 3000, rm -rf .next, npm run dev."
        : `Server error (${res.status}). Restart the dev server if this persists.`,
      res.status,
      trimmed.slice(0, 120)
    );
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new FetchJsonError(
      res.ok ? "Invalid JSON from server" : `Request failed (${res.status})`,
      res.status,
      trimmed.slice(0, 120)
    );
  }
}

export async function fetchJson<T>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(input, init);
  const data = await parseJsonResponse<T>(res);

  if (!res.ok) {
    const message =
      (data as { error?: string } | null)?.error ??
      `Request failed (${res.status})`;
    throw new FetchJsonError(message, res.status);
  }

  return data;
}

export async function fetchJsonSafe<T>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<
  { ok: true; data: T } | { ok: false; error: string; status: number }
> {
  try {
    const data = await fetchJson<T>(input, init);
    return { ok: true, data };
  } catch (e) {
    if (e instanceof FetchJsonError) {
      return { ok: false, error: e.message, status: e.status };
    }
    const message = e instanceof Error ? e.message : "Request failed";
    return { ok: false, error: message, status: 0 };
  }
}
