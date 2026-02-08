/** Normalized paper from any source (PubMed, OpenAlex). */
export interface NormalizedPaper {
  id: string;
  title: string;
  abstract: string;
  year: number | null;
  journal: string | null;
  studyType: string;
  source: "pubmed" | "openalex";
  doi?: string;
  pmid?: string;
  url?: string;
}

/** Required patient profile for clinical mode. Optional fields for research mode. */
export interface PatientProfile {
  /** Age in years. Required in clinical mode. */
  age?: number;
  /** Age range for research/optional use. */
  ageRange?: { min?: number; max?: number };
  /** Biological sex (e.g. male, female). Required in clinical mode. */
  sex?: string;
  /** Primary condition/indication. Required in clinical mode. */
  primaryCondition?: string;
  /** Legacy alias for primaryCondition (backwards compat). */
  condition?: string;
  /** Comorbidities or other relevant conditions. */
  comorbidities?: string[];
}

/** @deprecated Use PatientProfile. Kept for backwards compatibility. */
export type PatientParams = PatientProfile;

/** Literature agent: ranked papers. */
export interface LiteratureAgentOutput {
  rankedPapers: Array<{ paper: NormalizedPaper; relevanceScore: number; reason?: string }>;
  totalCount: number;
}

/** Trial-quality agent: per-paper assessment. */
export interface TrialQualityAssessment {
  studyDesign: string;
  biasRisk: "low" | "moderate" | "high";
  confidenceScore: number;
  sampleSizeAdequate: boolean;
  internalValidityNotes?: string;
}

export interface TrialQualityAgentOutput {
  assessments: Array<{ paperId: string; assessment: TrialQualityAssessment }>;
  summary: { rctCount: number; observationalCount: number; metaAnalysisCount: number; overallBiasRisk: string; totalSampleSize?: number };
}

/** Statistics agent: plain-language + strength score. */
export interface StatisticsAgentOutput {
  explanation: string;
  statisticalStrength: number;
  outcomeComparisons?: Array<{ label: string; value: string; bar: number }>;
}

/** Safety tier from PatientSafetyAgent. HARD WARNINGS for contraindicated/not-recommended. */
export type SafetyTier = "safe" | "caution" | "not-recommended" | "contraindicated";

/** Patient Safety agent: safety analysis, not just similarity. */
export interface PatientSafetyAgentOutput {
  safetyTier: SafetyTier;
  matchScore: number;
  mismatchReasons: string[];
  clinicalAlerts: string[];
  exclusionMatches: string[];
  demographicGaps: string[];
  alternativeOptions: string[];
  plainLanguageSummary: string;
  questionsForClinician: string[];
  /** @deprecated Use questionsForClinician. */
  questionsForDoctor?: string[];
}

/** @deprecated Use PatientSafetyAgentOutput. Backwards compat. */
export interface PatientMatchAgentOutput extends Omit<PatientSafetyAgentOutput, "questionsForClinician"> {
  questionsForDoctor?: string[];
}

/** Synthesis agent: defends output, lists objections, clinician + patient summaries. */
export interface SynthesisAgentOutput {
  summary: string;
  overallConfidence: number;
  disagreementLevel: number;
  clinicalReadiness: number;
  conflictingEvidence?: string;
  keyFindings: string[];
  keyCitations: string[];
  /** Supporting evidence for the recommendation. */
  supportingEvidence?: string[];
  /** Contradicting evidence or conflicting studies. */
  contradictingEvidence?: string[];
  /** Safety objections from PatientSafetyAgent (contraindications, exclusions). */
  safetyObjections?: string[];
  /** Bias, data gaps, or uncertainty. */
  biasOrDataGaps?: string[];
  /** Objection-to-response pairs for transparency. */
  objectionResponses?: Array<{ objection: string; response: string }>;
  /** Clinician-facing summary. */
  clinicianSummary?: string;
  /** Patient-facing plain-language explanation. */
  patientExplanation?: string;
  /** Justification for the confidence level. */
  confidenceJustification?: string;
  /** If true, system recommends DO NOT PROCEED. */
  doNotProceed?: boolean;
  /** Reason when evidence is insufficient or unsafe. */
  verdict?: "proceed" | "evidence_insufficient" | "recommendation_unsafe" | "do_not_proceed";
}

/** Full analyze API response for frontend. */
export interface AnalyzeResponse {
  query: string;
  mode: "clinical" | "research";
  patientProfile?: PatientProfile;
  papers: NormalizedPaper[];
  literature: LiteratureAgentOutput;
  trialQuality: TrialQualityAgentOutput;
  statistics: StatisticsAgentOutput;
  patientSafety: PatientSafetyAgentOutput;
  /** @deprecated Use patientSafety. Backwards compat. */
  patientMatch?: PatientSafetyAgentOutput;
  synthesis: SynthesisAgentOutput;
}

export interface AnalyzeRequestBody {
  query: string;
  mode?: "clinical" | "research";
  patient?: PatientProfile;
}
