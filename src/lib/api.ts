/**
 * Backend API base URL. Frontend only talks to the backend; keys stay server-side.
 */
const API_BASE = "http://localhost:3001";

export interface PatientProfile {
  age?: number;
  ageRange?: { min?: number; max?: number };
  sex?: string;
  primaryCondition?: string;
  condition?: string;
  comorbidities?: string[];
}

export interface AnalyzeRequestBody {
  query: string;
  mode?: "clinical" | "research";
  patient?: PatientProfile;
}

export interface NormalizedPaper {
  id: string;
  title: string;
  abstract: string;
  year: number | null;
  journal: string | null;
  studyType: string;
  source: string;
  doi?: string;
  pmid?: string;
  url?: string;
}

export type SafetyTier = "safe" | "caution" | "not-recommended" | "contraindicated";

/** Mirrors backend AnalyzeResponse for type-safe rendering. */
export interface AnalyzeResponse {
  query: string;
  mode: "clinical" | "research";
  patientProfile?: PatientProfile;
  papers: NormalizedPaper[];
  literature: {
    rankedPapers: Array<{ paper: NormalizedPaper; relevanceScore: number; reason?: string }>;
    totalCount: number;
  };
  trialQuality: {
    assessments: Array<{
      paperId: string;
      assessment: {
        studyDesign: string;
        biasRisk: "low" | "moderate" | "high";
        confidenceScore: number;
        sampleSizeAdequate: boolean;
        internalValidityNotes?: string;
      };
    }>;
    summary: {
      rctCount: number;
      observationalCount: number;
      metaAnalysisCount: number;
      overallBiasRisk: string;
      totalSampleSize?: number;
    };
  };
  statistics: {
    explanation: string;
    statisticalStrength: number;
    outcomeComparisons?: Array<{ label: string; value: string; bar: number }>;
  };
  patientSafety: {
    safetyTier: SafetyTier;
    matchScore: number;
    mismatchReasons: string[];
    clinicalAlerts: string[];
    exclusionMatches: string[];
    demographicGaps: string[];
    alternativeOptions: string[];
    plainLanguageSummary: string;
    questionsForClinician: string[];
    questionsForDoctor?: string[];
  };
  patientMatch?: {
    safetyTier?: SafetyTier;
    matchScore: number;
    mismatchReasons: string[];
    clinicalAlerts?: string[];
    exclusionMatches?: string[];
    demographicGaps?: string[];
    alternativeOptions?: string[];
    plainLanguageSummary?: string;
    questionsForClinician?: string[];
    questionsForDoctor?: string[];
  };
  synthesis: {
    summary: string;
    overallConfidence: number;
    disagreementLevel: number;
    clinicalReadiness: number;
    conflictingEvidence?: string;
    keyFindings: string[];
    keyCitations: string[];
    supportingEvidence?: string[];
    contradictingEvidence?: string[];
    safetyObjections?: string[];
    biasOrDataGaps?: string[];
    objectionResponses?: Array<{ objection: string; response: string }>;
    clinicianSummary?: string;
    patientExplanation?: string;
    confidenceJustification?: string;
    doNotProceed?: boolean;
    verdict?: "proceed" | "evidence_insufficient" | "recommendation_unsafe" | "do_not_proceed";
  };
}

export async function analyzeSearch(body: AnalyzeRequestBody): Promise<AnalyzeResponse> {
  const res = await fetch(`${API_BASE}/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as { error?: string }).error ?? "Analysis failed");
  }
  return res.json() as Promise<AnalyzeResponse>;
}

export async function healthCheck(): Promise<{ status: string }> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error("Backend not healthy");
  return res.json() as Promise<{ status: string }>;
}
