import { Router, Request, Response } from "express";
import { runAnalyzePipeline, IncompletePatientProfileError } from "../analyzePipeline.js";
import type { AnalyzeRequestBody, PatientProfile } from "../types.js";

type AnalyzeBody = Partial<AnalyzeRequestBody>;

function parsePatient(body: unknown): PatientProfile | undefined {
  if (!body || typeof body !== "object") return undefined;
  const p = body as Record<string, unknown>;
  const patient: PatientProfile = {};
  if (typeof p.age === "number") patient.age = p.age;
  if (p.ageRange && typeof p.ageRange === "object") {
    const ar = p.ageRange as Record<string, unknown>;
    if (typeof ar.min === "number") patient.ageRange = { ...patient.ageRange, min: ar.min };
    if (typeof ar.max === "number") patient.ageRange = { ...patient.ageRange, max: ar.max };
  }
  if (typeof p.sex === "string") patient.sex = p.sex;
  if (typeof p.primaryCondition === "string") patient.primaryCondition = p.primaryCondition;
  if (typeof p.condition === "string" && !patient.primaryCondition) patient.primaryCondition = p.condition;
  if (Array.isArray(p.comorbidities)) patient.comorbidities = p.comorbidities.filter((c): c is string => typeof c === "string");
  return Object.keys(patient).length ? patient : undefined;
}

const router = Router();

router.post("/analyze", async (req: Request, res: Response) => {
  try {
    const body = req.body as AnalyzeBody;
    const query = typeof body?.query === "string" ? body.query.trim() : "";
    if (!query) {
      res.status(400).json({ error: "Missing or invalid 'query' in request body." });
      return;
    }

    const mode = body?.mode === "clinical" ? "clinical" : "research";
    const patient = parsePatient(body?.patient);

    const result = await runAnalyzePipeline(query, patient, mode);
    res.json(result);
  } catch (err) {
    if (err instanceof IncompletePatientProfileError) {
      res.status(400).json({ error: err.message });
      return;
    }
    console.error("Analyze error:", err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Analysis failed.",
    });
  }
});

export default router;
