import { fetchPapers } from "./services/paperSources.js";
import { literatureAgent } from "./agents/literatureAgent.js";
import { trialQualityAgent } from "./agents/trialQualityAgent.js";
import { statisticsAgent } from "./agents/statisticsAgent.js";
import { patientSafetyAgent } from "./agents/patientSafetyAgent.js";
import { synthesisAgent } from "./agents/synthesisAgent.js";
import type { AnalyzeResponse, PatientProfile } from "./types.js";

export class IncompletePatientProfileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IncompletePatientProfileError";
  }
}

function isPatientProfileComplete(patient: PatientProfile): boolean {
  const ageOk = patient.age != null || (patient.ageRange?.min != null && patient.ageRange?.max != null);
  const sexOk = typeof patient.sex === "string" && patient.sex.trim().length > 0;
  const condOk =
    typeof patient.primaryCondition === "string" && patient.primaryCondition.trim().length > 0 ||
    (typeof patient.condition === "string" && patient.condition.trim().length > 0);
  return !!(ageOk && sexOk && condOk);
}

/**
 * Run full pipeline with safety-first logic.
 * Clinical mode: requires complete PatientProfile; rejects if incomplete.
 * Research mode: patient optional; flags uncertainty if missing.
 * Veto: contraindicated → Synthesis MUST output "Do Not Proceed"; not-recommended → must justify.
 */
export async function runAnalyzePipeline(
  query: string,
  patient?: PatientProfile | null,
  mode: "clinical" | "research" = "research"
): Promise<AnalyzeResponse> {
  if (mode === "clinical") {
    if (!patient || typeof patient !== "object") {
      throw new IncompletePatientProfileError(
        "Clinical mode requires a complete patient profile (age, sex, primaryCondition)."
      );
    }
    if (!isPatientProfileComplete(patient)) {
      throw new IncompletePatientProfileError(
        "Clinical mode requires age, sex, and primaryCondition. Please provide all required fields."
      );
    }
  }

  const papers = await fetchPapers(query);
  const literature = literatureAgent(query, papers);
  const rankedPapers = literature.rankedPapers.map((r) => r.paper);

  const [trialQuality, statistics, patientSafety] = await Promise.all([
    trialQualityAgent(rankedPapers),
    statisticsAgent(rankedPapers, query),
    patientSafetyAgent(rankedPapers, query, patient),
  ]);

  const synthesis = await synthesisAgent(
    query,
    rankedPapers,
    literature,
    trialQuality,
    statistics,
    patientSafety,
    mode
  );

  return {
    query,
    mode,
    patientProfile: patient ?? undefined,
    papers: rankedPapers,
    literature,
    trialQuality,
    statistics,
    patientSafety,
    patientMatch: patientSafety, // backwards compat
    synthesis,
  };
}
