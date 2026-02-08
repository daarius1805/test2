import { generateJson } from "../services/gemini.js";
import type {
  LiteratureAgentOutput,
  TrialQualityAgentOutput,
  StatisticsAgentOutput,
  PatientSafetyAgentOutput,
  SynthesisAgentOutput,
  NormalizedPaper,
} from "../types.js";

interface GeminiSynthesis {
  summary?: string;
  overallConfidence?: number;
  disagreementLevel?: number;
  clinicalReadiness?: number;
  conflictingEvidence?: string;
  keyFindings?: string[];
  keyCitations?: string[];
  supportingEvidence?: string[];
  contradictingEvidence?: string[];
  biasOrDataGaps?: string[];
  clinicianSummary?: string;
  patientExplanation?: string;
  confidenceJustification?: string;
  objectionResponses?: Array<{ objection: string; response: string }>;
  verdict?: "proceed" | "evidence_insufficient" | "recommendation_unsafe" | "do_not_proceed";
}

/**
 * Synthesis Agent: defends its output, lists objections, responds to each.
 * VETO: contraindicated → MUST output "Do Not Proceed", no recommendation.
 * not-recommended → must justify why evidence is insufficient.
 * All objections from PatientSafetyAgent, TrialQualityAgent, StatisticsAgent are passed forward.
 */
export async function synthesisAgent(
  query: string,
  papers: NormalizedPaper[],
  literature: LiteratureAgentOutput,
  trialQuality: TrialQualityAgentOutput,
  statistics: StatisticsAgentOutput,
  patientSafety: PatientSafetyAgentOutput,
  mode: "clinical" | "research" = "research"
): Promise<SynthesisAgentOutput> {
  const objections: string[] = [];
  const conflictCandidates: string[] = [];

  if (statistics.statisticalStrength >= 0.7 && trialQuality.summary.overallBiasRisk !== "low") {
    const msg = "Strong statistical results but trial quality or bias risk is not low.";
    conflictCandidates.push(msg);
    objections.push(msg);
  }
  if (patientSafety.matchScore < 0.7 && patientSafety.mismatchReasons.length) {
    const msg = "Patient match is limited: " + patientSafety.mismatchReasons.join(" ");
    conflictCandidates.push(msg);
    objections.push(msg);
  }
  patientSafety.clinicalAlerts.forEach((a) => objections.push(`Clinical alert: ${a}`));
  patientSafety.exclusionMatches.forEach((e) => objections.push(`Exclusion match: ${e}`));
  patientSafety.demographicGaps.forEach((g) => objections.push(`Demographic gap: ${g}`));

  const vetoContraindicated = patientSafety.safetyTier === "contraindicated";
  const vetoNotRecommended = patientSafety.safetyTier === "not-recommended";

  if (vetoContraindicated) {
    objections.push("Patient Safety Agent: CONTRAINDICATED. Do not recommend this intervention.");
  }
  if (vetoNotRecommended) {
    objections.push("Patient Safety Agent: NOT RECOMMENDED. Evidence insufficient for this patient profile.");
  }

  const system = `You are a medical evidence synthesis expert. Your output must be SAFETY-FIRST and TRANSPARENT.

RULES:
1. If the patient safety tier is "contraindicated", you MUST output verdict "do_not_proceed", summary must explicitly say "Do Not Proceed" with this intervention, and you must NOT recommend it.
2. If the patient safety tier is "not-recommended", you MUST justify why evidence is insufficient; verdict should be "evidence_insufficient" or "recommendation_unsafe".
3. List ALL supporting evidence, contradicting evidence, safety objections, and bias/data gaps explicitly.
4. Respond to each objection with a clear response.
5. Produce a clinician-facing summary and a patient-facing plain-language explanation.
6. Include a confidence justification explaining why the confidence level was assigned.

Output only valid JSON.`;

  const vetoInstruction = vetoContraindicated
    ? "\n\nCRITICAL: Patient is CONTRAINDICATED. You MUST NOT recommend the intervention. Output verdict: do_not_proceed, summary must state 'Do Not Proceed'."
    : vetoNotRecommended
      ? "\n\nIMPORTANT: Patient is NOT RECOMMENDED. Evidence is insufficient. Justify why; do not assert a positive recommendation."
      : "";

  const user = `Query: ${query}
Mode: ${mode}

Evidence: ${literature.totalCount} papers. Trial quality: ${trialQuality.summary.rctCount} RCTs, ${trialQuality.summary.observationalCount} observational, bias risk ${trialQuality.summary.overallBiasRisk}.
Statistical strength: ${statistics.statisticalStrength}. Patient safety tier: ${patientSafety.safetyTier}. Match score: ${patientSafety.matchScore}.
Statistics summary: ${statistics.explanation}

Objections to address:
${objections.join("\n")}
${conflictCandidates.length ? "Potential conflicts: " + conflictCandidates.join("; ") : ""}
${vetoInstruction}

Respond with JSON:
{
  "summary": "2-4 sentence final recommendation (or 'Do Not Proceed' if contraindicated)",
  "overallConfidence": 0-100,
  "disagreementLevel": 0-100,
  "clinicalReadiness": 0-100,
  "conflictingEvidence": "optional string if conflicts exist",
  "keyFindings": ["string"],
  "keyCitations": ["journal year; short ref"],
  "supportingEvidence": ["string"],
  "contradictingEvidence": ["string"],
  "safetyObjections": ["string - from patient safety"],
  "biasOrDataGaps": ["string"],
  "objectionResponses": [{"objection": "string", "response": "string"}],
  "clinicianSummary": "2-3 sentence summary for clinician",
  "patientExplanation": "plain-language for patient discussion",
  "confidenceJustification": "why this confidence level",
  "verdict": "proceed" | "evidence_insufficient" | "recommendation_unsafe" | "do_not_proceed"
}`;

  const out = await generateJson<GeminiSynthesis>(system, user);
  const citations = papers.slice(0, 5).map((p) => (p.journal ? `${p.journal} ${p.year ?? ""}` : p.title).trim());

  const verdict = out?.verdict ?? (vetoContraindicated ? "do_not_proceed" : vetoNotRecommended ? "evidence_insufficient" : "proceed");
  const doNotProceed = vetoContraindicated || verdict === "do_not_proceed";

  let summary = out?.summary ?? "Evidence was synthesized; see individual agent tabs for details.";
  if (vetoContraindicated && !summary.toLowerCase().includes("do not proceed")) {
    summary = `Do Not Proceed. ${summary}`;
  }

  const safetyObjections = [...patientSafety.clinicalAlerts, ...patientSafety.exclusionMatches].map(
    (s) => (s.startsWith("Clinical alert:") || s.startsWith("Exclusion match:") ? s : `Safety: ${s}`)
  );

  return {
    summary,
    overallConfidence: typeof out?.overallConfidence === "number" ? Math.max(0, Math.min(100, out.overallConfidence)) : doNotProceed ? 0 : 65,
    disagreementLevel: typeof out?.disagreementLevel === "number" ? Math.max(0, Math.min(100, out.disagreementLevel)) : 40,
    clinicalReadiness: typeof out?.clinicalReadiness === "number" ? Math.max(0, Math.min(100, out.clinicalReadiness)) : doNotProceed ? 0 : 50,
    conflictingEvidence: out?.conflictingEvidence ?? (conflictCandidates.length ? conflictCandidates.join(" ") : undefined),
    keyFindings: Array.isArray(out?.keyFindings) && out.keyFindings.length ? out.keyFindings : [statistics.explanation],
    keyCitations: Array.isArray(out?.keyCitations) && out.keyCitations.length ? out.keyCitations : citations,
    supportingEvidence: Array.isArray(out?.supportingEvidence) ? out.supportingEvidence : undefined,
    contradictingEvidence: Array.isArray(out?.contradictingEvidence) ? out.contradictingEvidence : undefined,
    safetyObjections: safetyObjections.length ? safetyObjections : undefined,
    biasOrDataGaps: Array.isArray(out?.biasOrDataGaps) ? out.biasOrDataGaps : undefined,
    objectionResponses: Array.isArray(out?.objectionResponses) ? out.objectionResponses : undefined,
    clinicianSummary: out?.clinicianSummary,
    patientExplanation: out?.patientExplanation ?? patientSafety.plainLanguageSummary,
    confidenceJustification: out?.confidenceJustification,
    doNotProceed,
    verdict,
  };
}
