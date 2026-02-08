import { useEffect, useState } from "react";
import { useParams, useSearchParams, useLocation, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ExternalLink,
  Download,
  AlertTriangle,
  CheckCircle,
  BookOpen,
  FlaskConical,
  BarChart3,
  Heart,
  ShieldCheck,
  Loader2,
  XCircle,
  AlertOctagon,
  Info,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import AgentSidebar from "@/components/AgentSidebar";
import ConfidenceBar from "@/components/ConfidenceBar";
import GlassCard from "@/components/GlassCard";
import { analyzeSearch, type AnalyzeResponse, type SafetyTier } from "@/lib/api";

const agentTitles: Record<string, string> = {
  research: "Research Analysis",
  "trial-quality": "Trial Quality Assessment",
  statistics: "Statistical Analysis",
  "patient-match": "Patient Safety",
  "patient-safety": "Patient Safety",
  ethics: "Ethics & Bias Analysis",
};

function getSafetyTierConfig(tier: SafetyTier) {
  switch (tier) {
    case "contraindicated":
      return {
        label: "CONTRAINDICATED",
        sublabel: "Do Not Proceed",
        icon: XCircle,
        className: "bg-destructive/20 border-destructive text-destructive",
        iconClassName: "text-destructive",
      };
    case "not-recommended":
      return {
        label: "NOT RECOMMENDED",
        sublabel: "Evidence insufficient for this patient",
        icon: AlertOctagon,
        className: "bg-amber-500/20 border-amber-500 text-amber-600 dark:text-amber-400",
        iconClassName: "text-amber-600 dark:text-amber-400",
      };
    case "caution":
      return {
        label: "CAUTION",
        sublabel: "Proceed with discussion",
        icon: AlertTriangle,
        className: "bg-amber-500/15 border-amber-500/70 text-amber-600 dark:text-amber-400",
        iconClassName: "text-amber-600 dark:text-amber-400",
      };
    case "safe":
    default:
      return {
        label: "SAFE",
        sublabel: "Evidence aligns with patient profile",
        icon: CheckCircle,
        className: "bg-emerald-500/15 border-emerald-500/70 text-emerald-600 dark:text-emerald-400",
        iconClassName: "text-emerald-600 dark:text-emerald-400",
      };
  }
}

const Results = () => {
  const { agentId = "research" } = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const queryFromUrl = searchParams.get("q") || "";
  const query = queryFromUrl || "Run a search from the Dashboard to see analysis.";
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(
    (location.state as { analysis?: AnalyzeResponse } | null)?.analysis ?? null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (analysis != null) return;
    if (!queryFromUrl) return;
    setError(null);
    setLoading(true);
    analyzeSearch({ query: queryFromUrl })
      .then(setAnalysis)
      .catch((e) => setError(e instanceof Error ? e.message : "Analysis failed"))
      .finally(() => setLoading(false));
  }, [queryFromUrl, analysis]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="flex">
          <AgentSidebar />
          <main className="flex-1 p-8 overflow-auto flex items-center justify-center min-h-[60vh]">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center">
              <Loader2 className="w-12 h-12 text-primary animate-spin mx-auto mb-4" />
              <p className="text-muted-foreground">Agents are analyzing…</p>
              <p className="text-sm text-muted-foreground mt-1">
                Fetching papers, assessing quality, and synthesizing evidence.
              </p>
            </motion.div>
          </main>
        </div>
      </div>
    );
  }

  if (error || (!analysis && queryFromUrl)) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="flex">
          <AgentSidebar />
          <main className="flex-1 p-8 overflow-auto flex items-center justify-center min-h-[60vh]">
            <div className="text-center max-w-md">
              <p className="text-destructive mb-2">{error ?? "No analysis data."}</p>
              <Link to="/dashboard" className="text-primary hover:underline">
                Return to Dashboard to run a search
              </Link>
            </div>
          </main>
        </div>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="flex">
          <AgentSidebar />
          <main className="flex-1 p-8 overflow-auto flex items-center justify-center min-h-[60vh]">
            <div className="text-center max-w-md">
              <p className="text-muted-foreground mb-2">
                No search query. Run a search from the Dashboard to see agent analysis.
              </p>
              <Link to="/dashboard" className="text-primary hover:underline">
                Go to Dashboard
              </Link>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const ps = analysis.patientSafety ?? analysis.patientMatch;
  const s = analysis.synthesis;
  const lit = analysis.literature;
  const tq = analysis.trialQuality;
  const stats = analysis.statistics;
  const safetyTier = (ps?.safetyTier ?? "caution") as SafetyTier;
  const config = getSafetyTierConfig(safetyTier);
  const isContraindicated = safetyTier === "contraindicated" || s.doNotProceed;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="flex">
        <AgentSidebar />
        <main className="flex-1 p-8 overflow-auto">
          <div className="max-w-4xl">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 transition"
            >
              <ArrowLeft className="w-4 h-4" /> Return to Overview
            </Link>

            {/* Safety Tier Banner - ALWAYS FIRST */}
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`mb-6 p-4 rounded-xl border-2 ${config.className} flex items-start gap-4`}
            >
              <config.icon className={`w-8 h-8 shrink-0 mt-0.5 ${config.iconClassName}`} />
              <div>
                <h2 className="font-display text-lg font-bold uppercase tracking-wide">{config.label}</h2>
                <p className="text-sm opacity-90 mt-0.5">{config.sublabel}</p>
                {ps?.clinicalAlerts && ps.clinicalAlerts.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {ps.clinicalAlerts.map((a, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm">
                        <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5" />
                        {a}
                      </li>
                    ))}
                  </ul>
                )}
                {ps?.exclusionMatches && ps.exclusionMatches.length > 0 && (
                  <div className="mt-2">
                    <span className="text-xs font-medium opacity-80">Exclusion matches:</span>
                    <ul className="mt-1 space-y-0.5 text-sm">
                      {ps.exclusionMatches.map((e, i) => (
                        <li key={i}>• {e}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </motion.div>

            <motion.div key={agentId} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <h1 className="font-display text-3xl font-bold text-foreground mb-2">
                {agentTitles[agentId] || "Analysis"}
              </h1>
              <p className="text-muted-foreground mb-8">{analysis.query}</p>

              <GlassCard className={`mb-6 ${isContraindicated ? "opacity-60" : ""}`}>
                <h2 className="font-display text-lg font-bold text-foreground mb-5">Evidence Summary</h2>
                {isContraindicated && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive mb-4">
                    <XCircle className="w-5 h-5 shrink-0" />
                    <span className="font-medium">Recommendation suppressed. Do not proceed with this intervention.</span>
                  </div>
                )}
                <div className="space-y-4">
                  <ConfidenceBar label="Overall Confidence" value={s.overallConfidence} icon="🟡" />
                  <ConfidenceBar label="Disagreement Level" value={s.disagreementLevel} icon="🔴" />
                  <ConfidenceBar label="Clinical Readiness" value={s.clinicalReadiness} icon="🔺" />
                </div>
                {s.confidenceJustification && (
                  <p className="text-sm text-muted-foreground mt-4 pt-4 border-t border-border/50">
                    <span className="font-medium text-foreground">Confidence justification:</span> {s.confidenceJustification}
                  </p>
                )}
              </GlassCard>

              <div className="grid md:grid-cols-3 gap-4 mb-8">
                <GlassCard>
                  <div className="flex items-center gap-2 mb-3">
                    <BookOpen className="w-4 h-4 text-primary" />
                    <h3 className="font-display font-semibold text-sm text-foreground">Research Agent</h3>
                  </div>
                  <div className="text-3xl font-bold text-foreground mb-1">{lit.totalCount}</div>
                  <p className="text-xs text-muted-foreground mb-3">• Ranked by relevance</p>
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {lit.rankedPapers[0]?.paper.title ?? "—"}
                  </p>
                  <Link
                    to="/results/research"
                    className="text-xs text-primary hover:underline mt-3 inline-flex items-center gap-1"
                  >
                    View Papers →
                  </Link>
                </GlassCard>
                <GlassCard>
                  <div className="flex items-center gap-2 mb-3">
                    <FlaskConical className="w-4 h-4 text-confidence-medium" />
                    <h3 className="font-display font-semibold text-sm text-foreground">Trial Quality Agent</h3>
                  </div>
                  <div className="mb-2">
                    <span className="text-foreground font-bold">RCTs: </span>
                    <span className="text-2xl font-bold text-foreground">{tq.summary.rctCount}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">• Observational: {tq.summary.observationalCount}</p>
                  <p className="text-xs text-muted-foreground">
                    • Bias Risk: <span className="text-confidence-medium">{tq.summary.overallBiasRisk}</span>
                  </p>
                  <Link
                    to="/results/trial-quality"
                    className="text-xs text-primary hover:underline mt-3 inline-flex items-center gap-1"
                  >
                    Review Trials →
                  </Link>
                </GlassCard>
                <GlassCard>
                  <div className="flex items-center gap-2 mb-3">
                    <BarChart3 className="w-4 h-4 text-secondary" />
                    <h3 className="font-display font-semibold text-sm text-foreground">Statistics Agent</h3>
                  </div>
                  <p className="text-sm font-semibold text-foreground mb-2">
                    Strength: {(stats.statisticalStrength * 100).toFixed(0)}%
                  </p>
                  <p className="text-xs text-muted-foreground line-clamp-2">{stats.explanation}</p>
                  <Link
                    to="/results/statistics"
                    className="text-xs text-primary hover:underline mt-3 inline-flex items-center gap-1"
                  >
                    Learn More →
                  </Link>
                </GlassCard>
              </div>

              {agentId === "research" && <ResearchContent analysis={analysis} isContraindicated={isContraindicated} />}
              {agentId === "trial-quality" && <TrialQualityContent analysis={analysis} />}
              {agentId === "statistics" && <StatisticsContent analysis={analysis} />}
              {(agentId === "patient-match" || agentId === "patient-safety") && (
                <PatientSafetyContent analysis={analysis} />
              )}
              {agentId === "ethics" && <EthicsContent />}
            </motion.div>
          </div>
        </main>
      </div>
    </div>
  );
};

function ResearchContent({
  analysis,
  isContraindicated,
}: {
  analysis: AnalyzeResponse;
  isContraindicated: boolean;
}) {
  const s = analysis.synthesis;
  const lit = analysis.literature;

  return (
    <GlassCard className={`space-y-4 ${isContraindicated ? "opacity-75" : ""}`}>
      {s.clinicianSummary && (
        <div className="p-3 rounded-lg bg-muted/30">
          <h4 className="text-sm font-medium text-foreground mb-1">Clinician Summary</h4>
          <p className="text-sm text-foreground/80">{s.clinicianSummary}</p>
        </div>
      )}

      {s.patientExplanation && (
        <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
          <h4 className="text-sm font-medium text-foreground mb-1 flex items-center gap-2">
            <Info className="w-4 h-4" /> For Patient Discussion
          </h4>
          <p className="text-sm text-foreground/80">{s.patientExplanation}</p>
        </div>
      )}

      {s.supportingEvidence && s.supportingEvidence.length > 0 && (
        <div>
          <h4 className="text-sm font-medium text-foreground mb-2 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-500" /> Supporting Evidence
          </h4>
          <ul className="space-y-2">
            {s.supportingEvidence.map((item, i) => (
              <li key={i} className="text-sm text-foreground/80 flex items-start gap-2">
                <span className="text-emerald-500">•</span> {item}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(s.contradictingEvidence?.length || s.safetyObjections?.length || s.biasOrDataGaps?.length) ? (
        <div className="pt-4 border-t border-border/50 space-y-3">
          {s.safetyObjections && s.safetyObjections.length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-destructive mb-2 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> Safety Objections
              </h4>
              <ul className="space-y-1">
                {s.safetyObjections.map((o, i) => (
                  <li key={i} className="text-sm text-destructive/90">• {o}</li>
                ))}
              </ul>
            </div>
          )}
          {s.contradictingEvidence && s.contradictingEvidence.length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-confidence-medium mb-2">Contradicting Evidence</h4>
              <ul className="space-y-1">
                {s.contradictingEvidence.map((c, i) => (
                  <li key={i} className="text-sm text-muted-foreground">• {c}</li>
                ))}
              </ul>
            </div>
          )}
          {s.biasOrDataGaps && s.biasOrDataGaps.length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-confidence-medium mb-2">Bias or Data Gaps</h4>
              <ul className="space-y-1">
                {s.biasOrDataGaps.map((b, i) => (
                  <li key={i} className="text-sm text-muted-foreground">• {b}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : null}

      {s.objectionResponses && s.objectionResponses.length > 0 && (
        <div className="pt-4 border-t border-border/50">
          <h4 className="text-sm font-medium text-foreground mb-3">Objection Responses</h4>
          <div className="space-y-3">
            {s.objectionResponses.map((r, i) => (
              <div key={i} className="p-3 rounded-lg bg-muted/30 text-sm">
                <p className="text-destructive/90 font-medium">Objection: {r.objection}</p>
                <p className="text-foreground/80 mt-1">Response: {r.response}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <h3 className="font-display font-bold text-foreground">Key Findings</h3>
      <ul className="space-y-3">
        {s.keyFindings.map((item, i) => (
          <li key={i} className="flex items-start gap-3 text-sm text-foreground/80">
            <CheckCircle className="w-4 h-4 text-confidence-high mt-0.5 shrink-0" />
            {item}
          </li>
        ))}
      </ul>

      {s.conflictingEvidence && (
        <div className="pt-4 border-t border-border/50">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-confidence-medium" />
            <span className="text-sm font-medium text-foreground">Conflicting Evidence Found</span>
          </div>
          <p className="text-sm text-muted-foreground">{s.conflictingEvidence}</p>
        </div>
      )}

      <div className="pt-3">
        <h4 className="text-sm font-medium text-foreground mb-2">Key Citations</h4>
        <div className="space-y-2">
          {s.keyCitations.map((cite, i) => (
            <a key={i} href="#" className="flex items-center gap-2 text-xs text-primary hover:underline">
              <ExternalLink className="w-3 h-3" /> {cite}
            </a>
          ))}
        </div>
      </div>

      <div className="pt-3 border-t border-border/50">
        <h4 className="text-sm font-medium text-foreground mb-2">Ranked Papers ({lit.totalCount})</h4>
        <ul className="space-y-2">
          {lit.rankedPapers.slice(0, 5).map((r) => (
            <li key={r.paper.id} className="text-sm">
              <a
                href={r.paper.url}
                target="_blank"
                rel="noreferrer"
                className="text-primary hover:underline"
              >
                {r.paper.title}
              </a>
              <span className="text-muted-foreground text-xs ml-2">
                ({(r.relevanceScore * 100).toFixed(0)}% relevance)
              </span>
            </li>
          ))}
        </ul>
      </div>
    </GlassCard>
  );
}

function TrialQualityContent({ analysis }: { analysis: AnalyzeResponse }) {
  const tq = analysis.trialQuality;
  return (
    <GlassCard className="space-y-4">
      <h3 className="font-display font-bold text-foreground">Trial Quality Assessment</h3>
      <div className="grid grid-cols-2 gap-4">
        <div className="p-4 rounded-lg bg-muted/30">
          <span className="text-xs text-muted-foreground">Total RCTs</span>
          <div className="text-2xl font-bold text-foreground">{tq.summary.rctCount}</div>
        </div>
        <div className="p-4 rounded-lg bg-muted/30">
          <span className="text-xs text-muted-foreground">Observational</span>
          <div className="text-2xl font-bold text-foreground">{tq.summary.observationalCount}</div>
        </div>
        <div className="p-4 rounded-lg bg-muted/30">
          <span className="text-xs text-muted-foreground">Meta-analyses</span>
          <div className="text-2xl font-bold text-foreground">{tq.summary.metaAnalysisCount}</div>
        </div>
        <div className="p-4 rounded-lg bg-muted/30">
          <span className="text-xs text-muted-foreground">Bias Risk</span>
          <div className="text-2xl font-bold text-confidence-medium capitalize">{tq.summary.overallBiasRisk}</div>
        </div>
      </div>
      <h4 className="text-sm font-medium text-foreground mt-4">Per-paper assessment</h4>
      <ul className="space-y-2">
        {tq.assessments.map((a) => (
          <li key={a.paperId} className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{a.assessment.studyDesign}</span> — bias:{" "}
            {a.assessment.biasRisk}, confidence: {(a.assessment.confidenceScore * 100).toFixed(0)}%
            {a.assessment.internalValidityNotes && ` — ${a.assessment.internalValidityNotes}`}
          </li>
        ))}
      </ul>
    </GlassCard>
  );
}

function StatisticsContent({ analysis }: { analysis: AnalyzeResponse }) {
  const stats = analysis.statistics;
  const comparisons = stats.outcomeComparisons?.length
    ? stats.outcomeComparisons
    : [
        {
          label: "Statistical strength",
          value: `${(stats.statisticalStrength * 100).toFixed(0)}%`,
          bar: stats.statisticalStrength * 100,
        },
      ];
  return (
    <GlassCard className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display font-bold text-foreground">Outcome Comparisons</h3>
        <button type="button" className="text-xs text-primary flex items-center gap-1 hover:underline">
          <Download className="w-3 h-3" /> Export CSV
        </button>
      </div>
      <p className="text-sm text-foreground/80">{stats.explanation}</p>
      <div className="space-y-3">
        {comparisons.map((item, i) => (
          <div key={i}>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-foreground/80">{item.label}</span>
              <span className="text-foreground font-medium">{item.value}</span>
            </div>
            <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full"
                style={{ width: `${Math.min(100, item.bar)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}

function PatientSafetyContent({ analysis }: { analysis: AnalyzeResponse }) {
  const ps = analysis.patientSafety ?? analysis.patientMatch;
  if (!ps) return null;
  const questions = ps.questionsForClinician ?? ps.questionsForDoctor ?? [];

  return (
    <GlassCard className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <Heart className="w-4 h-4 text-destructive" />
        <span className="text-xs font-medium text-destructive">⚠ Not Medical Advice</span>
      </div>

      <h3 className="font-display font-bold text-foreground">Plain-Language Summary</h3>
      <p className="text-sm text-foreground/80 leading-relaxed">
        {ps.plainLanguageSummary ??
          "Consider discussing with your doctor how well the study populations match your situation."}
      </p>

      {(ps.mismatchReasons?.length ?? 0) > 0 && (
        <div className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Match score: {(ps.matchScore * 100).toFixed(0)}%</span>
          <ul className="mt-1 list-disc list-inside">
            {ps.mismatchReasons!.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {ps.demographicGaps && ps.demographicGaps.length > 0 && (
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
          <h4 className="text-sm font-medium text-foreground mb-2">Demographic Gaps</h4>
          <ul className="space-y-1 text-sm text-foreground/80">
            {ps.demographicGaps.map((g, i) => (
              <li key={i}>• {g}</li>
            ))}
          </ul>
        </div>
      )}

      {ps.alternativeOptions && ps.alternativeOptions.length > 0 && (
        <div className="p-3 rounded-lg bg-muted/30">
          <h4 className="text-sm font-medium text-foreground mb-2">Alternative Options</h4>
          <ul className="space-y-1 text-sm text-foreground/80">
            {ps.alternativeOptions.map((a, i) => (
              <li key={i}>• {a}</li>
            ))}
          </ul>
        </div>
      )}

      {questions.length > 0 && (
        <div className="pt-4">
          <h4 className="text-sm font-medium text-foreground mb-3">Questions the Clinician Should Ask</h4>
          <ul className="space-y-2">
            {questions.map((q, i) => (
              <li key={i} className="text-sm text-foreground/70 flex items-start gap-2">
                <span className="text-primary">•</span> {q}
              </li>
            ))}
          </ul>
        </div>
      )}
    </GlassCard>
  );
}

const EthicsContent = () => (
  <GlassCard className="space-y-4">
    <h3 className="font-display font-bold text-foreground">Ethics & Bias Analysis</h3>
    <p className="text-sm text-muted-foreground">
      Ethics agent (bias, population representation) can be added in a future backend iteration. For now, consider
      the Trial Quality and Patient Safety tabs for bias and applicability.
    </p>
    <div className="space-y-3">
      {[
        {
          level: "warning",
          text: "Consider limited representation of some populations in training data",
        },
        {
          level: "info",
          text: "Review trial quality and patient safety tabs for applicability",
        },
      ].map((item, i) => (
        <div
          key={i}
          className={`flex items-start gap-3 p-3 rounded-lg ${
            item.level === "warning" ? "bg-confidence-medium/10" : "bg-muted/30"
          }`}
        >
          <ShieldCheck
            className={`w-4 h-4 mt-0.5 shrink-0 ${
              item.level === "warning" ? "text-confidence-medium" : "text-muted-foreground"
            }`}
          />
          <span className="text-sm text-foreground/80">{item.text}</span>
        </div>
      ))}
    </div>
  </GlassCard>
);

export default Results;
