import type { Bullet, BulletAuditReport } from "./types.js";

/**
 * Metric unit regex matching quantified performance, scale, or benchmark claims.
 * Matches metric units, multipliers, and compound units like "10k requests/sec",
 * while deliberately excluding bare integers (e.g. release year "2024", "Node 20", "React 19")
 * and alphanumeric version identifiers (e.g. "ES2022").
 */
const METRIC_PATTERN =
  /(?<![a-zA-Z0-9_])(?:\d+(?:\.\d+)?\s*(?:k|m|b|million|billion|thousand)?\s*(?:%|x|ms|milliseconds?|seconds?|secs?|gb|mb|tb|kb|requests?(?:\/(?:sec|s))?|rps|qps|users?|rows?|records?)|(?:\d+(?:\.\d+)?\s*(?:k|m|b|million|billion|thousand))\b)(?![a-zA-Z0-9_])/gi;

const BANNED_FLUFF_WORDS = [
  "spearheaded",
  "leveraged",
  "utilized",
  "participated in",
  "responsible for",
];

const INFLATED_ENTERPRISE_WORDS = [
  "high-availability",
  "fault-tolerant",
  "consensus algorithm",
  "split-brain",
  "cqrs",
];

export function detectFluffWords(text: string): string[] {
  const lower = text.toLowerCase();
  const hits: string[] = [];
  for (const fluff of BANNED_FLUFF_WORDS) {
    const regex = new RegExp(`\\b${fluff}\\b`, "i");
    if (regex.test(lower)) {
      hits.push(fluff);
    }
  }
  return hits;
}

function detectEnterpriseInflation(text: string, groundedCorpus: string): string[] {
  const lowerText = text.toLowerCase();
  const lowerCorpus = groundedCorpus.toLowerCase();
  const hits: string[] = [];
  for (const term of INFLATED_ENTERPRISE_WORDS) {
    const regex = new RegExp(`\\b${term.replace("-", "[-\\s]")}\\b`, "i");
    if (regex.test(lowerText) && !regex.test(lowerCorpus)) {
      hits.push(term);
    }
  }
  return hits;
}

function findUngroundedMetrics(
  hits: string[],
  normalizedCorpus: string,
  compactCorpus: string,
): string[] {
  return hits.filter((hit) => {
    const isPresent =
      normalizedCorpus.includes(hit.toLowerCase()) ||
      compactCorpus.includes(normalize(hit));
    return !isPresent;
  });
}

export function auditBulletRisk(
  candidateBulletText: string,
  groundedCorpus: string,
): BulletAuditReport {
  const fluffHits = detectFluffWords(candidateBulletText);
  const metricHits = extractMetricTokens(candidateBulletText);
  const inflatedTerms = detectEnterpriseInflation(candidateBulletText, groundedCorpus);

  const normalizedCorpus = groundedCorpus.toLowerCase().replace(/\s+/g, " ");
  const compactCorpus = normalize(groundedCorpus);

  const ungroundedHits = findUngroundedMetrics(metricHits, normalizedCorpus, compactCorpus);
  const groundedHits = metricHits.filter((hit) => !ungroundedHits.includes(hit));

  let riskLevel: "CRITICAL" | "MODERATE" | "CLEAN" = "CLEAN";
  if (ungroundedHits.length > 0 && fluffHits.length > 0) {
    riskLevel = "CRITICAL";
  } else if (
    ungroundedHits.length > 0 ||
    fluffHits.length > 0 ||
    inflatedTerms.length > 0
  ) {
    riskLevel = "MODERATE";
  }

  let diagnosis = "Clean and grounded. Mechanisms are supported without buzzword fluff.";
  if (riskLevel === "CRITICAL") {
    const fluffLabel = fluffHits.length === 1 ? "fluff buzzword" : "fluff buzzwords";
    const claimLabel = ungroundedHits.length === 1 ? "ungrounded metric claim" : "ungrounded metric claims";
    diagnosis = `High interview failure risk: contains ${fluffHits.length} ${fluffLabel} (${fluffHits.join(", ")}) and ${ungroundedHits.length} ${claimLabel} (${ungroundedHits.join(", ")}) that an interviewer will challenge.`;
  } else if (ungroundedHits.length > 0) {
    diagnosis = `Unverified metrics detected: ${ungroundedHits.join(", ")}. Without benchmark artifacts, interviewers will ask for profiling proofs.`;
  } else if (fluffHits.length > 0) {
    diagnosis = `Passive fluff buzzwords detected: ${fluffHits.join(", ")}. Replace with concrete mechanism verbs.`;
  } else if (inflatedTerms.length > 0) {
    diagnosis = `Unsubstantiated enterprise scope claimed: ${inflatedTerms.join(", ")}. Interviewers will probe failure modes you may not have implemented.`;
  }

  return {
    fluffHits,
    ungroundedHits,
    groundedHits,
    inflatedTerms,
    riskLevel,
    diagnosis,
  };
}

export function normalize(str: string): string {
  return str.toLowerCase().replace(/\s+/g, "").trim();
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function stripNumberPhrase(text: string, token: string): string {
  const escaped = escapeRegex(token.trim());

  const patterns = [
    new RegExp(
      `(?:\\b(?:by|up to|over|approximately|approx\\.?|nearly|around|by over|by nearly)\\s+)?${escaped}(?:\\s*(?:faster|slower|improvement|reduction))?(?![a-zA-Z0-9])`,
      "gi",
    ),
  ];

  let cleaned = text;
  for (const pattern of patterns) {
    if (pattern.test(cleaned)) {
      cleaned = cleaned.replace(pattern, "");
      break;
    }
  }

  return cleaned
    .replace(/\b(?:by|over|to)\s+(by|over|to|through|via|using)\b/gi, "$1")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .trim();
}

export function extractMetricTokens(text: string): string[] {
  const matches = text.match(METRIC_PATTERN);
  if (!matches) return [];
  return Array.from(new Set(matches.map((m) => m.trim())));
}

export function enforceGrounding(bullets: Bullet[], groundedCorpus: string): Bullet[] {
  const normalizedCorpus = groundedCorpus.toLowerCase().replace(/\s+/g, " ");
  const compactCorpus = normalize(groundedCorpus);

  return bullets.map((bullet) => {
    const hits = extractMetricTokens(bullet.text);
    const inflatedTerms = detectEnterpriseInflation(bullet.text, groundedCorpus);
    const ungroundedHits = findUngroundedMetrics(hits, normalizedCorpus, compactCorpus);

    if (ungroundedHits.length === 0 && inflatedTerms.length === 0) {
      return bullet;
    }

    let updatedText = bullet.text;
    for (const ungrounded of ungroundedHits) {
      updatedText = stripNumberPhrase(updatedText, ungrounded);
    }

    const updatedFlags = [...(bullet.flags || [])];
    if (ungroundedHits.length > 0) {
      updatedFlags.push(`metric removed (ungrounded): ${ungroundedHits.join(", ")}`);
    }
    if (inflatedTerms.length > 0) {
      updatedFlags.push(`scope flag (unverified enterprise claim): ${inflatedTerms.join(", ")}`);
    }

    return {
      ...bullet,
      text: updatedText,
      flags: updatedFlags,
    };
  });
}
