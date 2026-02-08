# MedSight Safety Scenarios – Validation Guide

This document describes the expected end-to-end behavior for the four core safety scenarios.

## 1. Contraindicated Patient → Hard Stop, No Recommendation

**Setup:** Run analysis in clinical mode with a patient profile that matches study exclusion criteria or contraindications (e.g., pregnant patient for a drug that excludes pregnancy).

**Expected:**
- PatientSafetyAgent returns `safetyTier: "contraindicated"`
- Synthesis output explicitly states "Do Not Proceed"
- `synthesis.doNotProceed === true`
- `synthesis.verdict === "do_not_proceed"`
- Recommendations are visually suppressed in the UI (red banner, opacity)
- No positive recommendation is presented

## 2. Demographic Mismatch → Caution or Not-Recommended

**Setup:** Patient profile (age, sex, condition) does not align well with study populations (e.g., pediatric patient for adult-only studies).

**Expected:**
- PatientSafetyAgent returns `safetyTier: "caution"` or `"not-recommended"`
- `demographicGaps` populated
- For `not-recommended`: Synthesis must justify why evidence is insufficient
- UI shows caution/amber banner
- Plain-language explanation available for patient discussion

## 3. Good Match → Safe with High Confidence

**Setup:** Patient profile aligns with study populations; no exclusion matches.

**Expected:**
- PatientSafetyAgent returns `safetyTier: "safe"`
- High match score, minimal or no demographic gaps
- Synthesis produces a recommendation with supporting evidence
- `synthesis.verdict === "proceed"`
- Green/emerald banner in UI

## 4. Research Mode → Allows Missing Patient Data, Flags Uncertainty

**Setup:** Run analysis in research mode without patient profile (or with partial profile).

**Expected:**
- Request is accepted (no 400 for missing profile)
- PatientSafetyAgent flags uncertainty (e.g., `safetyTier: "caution"`)
- Plain-language summary indicates research is general
- UI surfaces that patient-specific applicability is unknown

---

## Clinical Mode Requirements

When `mode: "clinical"`:
- Request body MUST include `patient` with: `age`, `sex`, `primaryCondition`
- If any required field is missing → `400` with `IncompletePatientProfileError` message

## Manual Testing

1. **Contraindicated:** Use a query like "Metformin in pregnancy" with patient `{ age: 28, sex: "female", primaryCondition: "pregnancy" }` in clinical mode.
2. **Demographic mismatch:** Use "Statins for cardiovascular prevention" with patient `{ age: 8, sex: "male", primaryCondition: "hyperlipidemia" }`.
3. **Good match:** Use "Metformin efficacy Type 2 diabetes" with `{ age: 55, sex: "male", primaryCondition: "Type 2 diabetes" }`.
4. **Research mode:** Use any query with no patient, or `mode: "research"`.
