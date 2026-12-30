export type BulletCategory = "systems" | "api" | "reliability";

export interface SignalSet {
  stack: {
    language: string | null;
    runtime: string | null;
    frameworks: string[];
    databases: string[];
    caches: string[];
    externalApis: string[];
  };
  presence: {
    hasDockerfile: boolean;
    hasCI: boolean;
    hasTests: boolean;
    hasMigrations: boolean;
    hasEnvExample: boolean;
  };
  declaredFeatures: string[];
  rawSource: string;
}

export interface Claim {
  id: string;
  category: BulletCategory;
  text: string;
  evidence: string[];
  status: "grounded" | "needs-drill";
  drillQuestion?: string;
  drillAnswer?: string;
  purged?: boolean;
}

export interface TruthDrillQuestion {
  claimId: string;
  question: string;
  options?: string[];
}

export interface BulletDefense {
  question: string;
  script: string;
  codeProof?: string;
  tradeOffRationale?: string;
}

export interface Bullet {
  category: BulletCategory;
  text: string;
  grounding: string[];
  defense: BulletDefense;
  flags: string[];
}

export interface BulletAuditReport {
  fluffHits: string[];
  ungroundedHits: string[];
  groundedHits: string[];
  inflatedTerms: string[];
  riskLevel: "CRITICAL" | "MODERATE" | "CLEAN";
  diagnosis: string;
}

export interface ParsedGitHubUrl {
  owner: string;
  repo: string;
  branch?: string;
}

export interface GitHubIngestOptions {
  token?: string;
  fetchImpl?: typeof fetch;
}

export interface GitHubIngestResult {
  rawSource: string;
  repoRef: string;
  owner: string;
  repo: string;
  branch: string;
  treeFlags: {
    hasDockerfile: boolean;
    hasCI: boolean;
    hasTests: boolean;
    hasMigrations: boolean;
    hasEnvExample: boolean;
  };
  warning?: string;
}
