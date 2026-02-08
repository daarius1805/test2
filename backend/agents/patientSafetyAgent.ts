import { generateJson } from "../services/gemini.js";
import type { NormalizedPaper, PatientProfile, PatientSafetyAgentOutput, SafetyTier } from "../types.js";

interface GeminiSafetyOutput {
  safetyTier?: "safe" | "caution" | "not-recommended" | "contraindicated";
  matchScore?: number;
  clinicalAlerts?: string[];
  exclusionMatches?: string[];
  demographicGaps?: string[];
  alternativeOptions?: string[];
  plainLanguageSummary?: string;
  questionsForClinician?: string[];
  mismatchReasons?: string[];
}

function buildPatientContext(patient?: PatientProfile | null): string {
  if (!patient) return "No patient profile provided. Treat as general population; flag uncertainty.";
  const parts: string[] = [];
  const age = patient.age ?? (patient.ageRange ? `${patient.ageRange.min ?? "?"}-${patient.ageRange.max ?? "?"}` : undefined);
  if (age != null) parts.push(`Age: ${age}`);
  if (patient.sex) parts.push(`Sex: ${patient.sex}`);
  const cond = patient.primaryCondition ?? patient.condition;
  if (cond) parts.push(`Primary condition: ${cond}`);
  if (patient.comorbidities?.length) parts.push(`Comorbidities: ${patient.comorbidities.join(", ")}`);
  return parts.length ? parts.join(". ") : "Minimal patient data provided.";
}

/**
 * Patient Safety Agent: SAFETY ANALYSIS, not just similarity.
 * Scans papers for exclusion criteria, contraindications, demographic gaps.
 * Assigns safety tier; contraindicated/not-recommended are HARD WARNINGS.
 */
export async function patientSafetyAgent(
  papers: NormalizedPaper[],
  query: string,
  patient?: PatientProfile | null
): Promise<PatientSafetyAgentOutput> {
  const patientContext = buildPatientContext(patient);
  const combinedText = papers
    .slice(0, 8)
    .map((p) => `[${p.title}]\n${p.abstract}`)
    .join("\n\n");

  const system = `You are a clinical safety analyst. Your job is to assess whether the evidence from these studies applies SAFELY to the given patient.

SAFETY TIERS (choose one):
- safe: Evidence clearly applies; no known contraindications or exclusions for this patient.
- caution: Minor demographic gaps or limitations; proceed with discussion.
- not-recommended: Significant exclusion/match issues; evidence is INSUFFICIENT for this patient. Do NOT recommend without strong justification.
- contraindicated: Patient appears to meet EXCLUSION CRITERIA or CONTRAINDICATIONS in the studies. DO NOT RECOMMEND.

Scan abstracts for: explicit exclusion criteria, contraindications, age/sex restrictions, pregnancy warnings, comorbidity exclusions.
Output only valid JSON.`;

  const user = `Query: ${query}

Patient: ${patientContext}

Study abstracts:
${combinedText.slice(0, 12000)}

Respond with JSON:
{
  "safetyTier": "safe" | "caution" | "not-recommended" | "contraindicated",
  "matchScore": number 0-1,
  "clinicalAlerts": ["string - urgent clinical warnings"],
  "exclusionMatches": ["string - if patient matches study exclusion criteria"],
  "demographicGaps": ["string - age/sex/population mismatches"],
  "alternativeOptions": ["string - alternatives if current intervention not suitable"],
  "plainLanguageSummary": "string - for patient discussion",
  "questionsForClinician": ["string - questions the clinician should consider"],
  "mismatchReasons": ["string - reasons match is limited"]
}`;

  const out = await generateJson<GeminiSafetyOutput>(system, user);

  const safetyTier: SafetyTier =
    out?.safetyTier && ["safe", "caution", "not-recommended", "contraindicated"].includes(out.safetyTier)
      ? out.safetyTier
      : patient
        ? "caution"
        : "caution";

  const matchScore = typeof out?.matchScore === "number" ? Math.max(0, Math.min(1, out.matchScore)) : 0.75;

  const clinicalAlerts = Array.isArray(out?.clinicalAlerts) ? out.clinicalAlerts : [];
  const exclusionMatches = Array.isArray(out?.exclusionMatches) ? out.exclusionMatches : [];
  const demographicGaps = Array.isArray(out?.demographicGaps) ? out.demographicGaps : [];
  const alternativeOptions = Array.isArray(out?.alternativeOptions) ? out.alternativeOptions : [];
  const questionsForClinician = Array.isArray(out?.questionsForClinician)
    ? out.questionsForClinician
    : [
        "Does this evidence apply to my patient's age and condition?",
        "Are there known contraindications for this patient?",
      ];
  const mismatchReasons = Array.isArray(out?.mismatchReasons) ? out.mismatchReasons : [];

  let plainLanguageSummary = out?.plainLanguageSummary ?? "";
  if (!plainLanguageSummary) {
    if (safetyTier === "contraindicated") {
      plainLanguageSummary =
        "The studies suggest this intervention may not be appropriate for this patient. Discuss alternatives with your doctor.";
    } else if (safetyTier === "not-recommended") {
      plainLanguageSummary =
        "Evidence may not apply well to your situation. Ask your doctor how the studies compare to your case.";
    } else if (!patient) {
      plainLanguageSummary =
        "Research summaries are general. For personalized relevance, add age, sex, and condition.";
    } else {
      plainLanguageSummary = "Consider discussing with your doctor how well the study populations match your situation.";
    }
  }

  return {
    safetyTier,
    matchScore,
    mismatchReasons,
    clinicalAlerts,
    exclusionMatches,
    demographicGaps,
    alternativeOptions,
    plainLanguageSummary,
    questionsForClinician,
    questionsForDoctor: questionsForClinician,
  };
}
