function normalize(s: string): string {
  return s.toLowerCase().trim().replace(/\s+/g, " ");
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill(0)
  );
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

/**
 * Score how well a contact name matches the spoken recipient name.
 * Returns 0 for no match. Does not use loose substring matching.
 */
export function scoreNameMatch(query: string, contactName: string): number {
  const q = normalize(query);
  const name = normalize(contactName);
  if (!q || !name) return 0;

  if (name === q) return 100;

  const qParts = q.split(" ");
  const nameParts = name.split(" ");

  if (qParts.length >= 2 && name.startsWith(q)) return 95;

  const qFirst = qParts[0];
  const nameFirst = nameParts[0];

  if (qFirst === nameFirst) {
    if (qParts.length === 1) return 90;
    const qRest = qParts.slice(1).join(" ");
    const nameRest = nameParts.slice(1).join(" ");
    if (nameRest.startsWith(qRest)) return 92;
    return 0;
  }

  if (qParts.length === 1 && qFirst.length >= 4) {
    const dist = levenshtein(qFirst, nameFirst);
    if (dist === 1) return 55;
  }

  return 0;
}
