"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { AlertTriangle, BrainCircuit, CheckCircle2, RefreshCw } from "lucide-react";
import type {
  AiAdvisoryResponse,
  BrokerEnvironment,
  BrokerPosition,
} from "@airbase/domain/types.ts";
import { fetchAiLedger, runAiAdvisory, type AiLedgerPayload } from "@/lib/api/client";
import { fmtTime, REGIME_LABELS } from "./format";

interface AiCenterViewProps {
  user: User;
  environment: BrokerEnvironment;
  positions: BrokerPosition[];
  defaultEpic: string | null;
}

type TaskType =
  | "REGIME_REVIEW"
  | "POSITION_REVIEW"
  | "THESIS_EVALUATION"
  | "RISK_EXPLANATION"
  | "POST_TRADE_REVIEW";

export function AiCenterView({
  user,
  environment,
  positions,
  defaultEpic,
}: AiCenterViewProps) {
  const [ledger, setLedger] = useState<AiLedgerPayload | null>(null);
  const [provider, setProvider] = useState<"gemini" | "openai" | "both">("gemini");
  const [taskType, setTaskType] = useState<TaskType>("REGIME_REVIEW");
  const [epic, setEpic] = useState(defaultEpic ?? "");
  const [positionDealId, setPositionDealId] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const [outputs, setOutputs] = useState<AiAdvisoryResponse[]>([]);
  const [disagreement, setDisagreement] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const loadLedger = useCallback(async () => {
    try {
      const data = await fetchAiLedger(user);
      setLedger(data);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Failed to load AI ledger.",
      });
    }
  }, [user]);

  useEffect(() => {
    void loadLedger();
  }, [loadLedger]);

  async function handleRun() {
    setBusy(true);
    setFeedback(null);
    setDisagreement(false);
    try {
      const res = await runAiAdvisory(user, {
        provider,
        environment,
        taskType,
        epic: epic.trim() ? epic.trim().toUpperCase() : null,
        positionDealId: positionDealId || null,
        notes: notes.trim() || undefined,
      });
      setOutputs(res.outputs);
      setDisagreement(res.disagreement);
      if (res.errors.length > 0) {
        setFeedback({
          kind: "error",
          text: res.errors.map((e) => `${e.provider.toUpperCase()}: ${e.error}`).join(" | "),
        });
      } else {
        setFeedback({
          kind: "ok",
          text: `Structured advisory recorded from ${res.outputs.map((o) => o.provider).join(" & ")}.`,
        });
      }
      void loadLedger();
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "AI gateway request failed.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Intelligence & AI Model Gateway
          </h1>
          <p className="mt-1 text-sm text-[var(--ab-muted)]">
            Server-side structured advisory from Google Gemini and OpenAI. AI outputs are strictly
            advisory and cannot bypass the deterministic Layer A Risk Engine.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono">
          <span className="inline-flex items-center gap-1.5 text-[var(--ab-muted)]">
            <span
              className={`w-2 h-2 rounded-full ${
                ledger?.providers?.gemini?.configured
                  ? "bg-[var(--ab-positive)]"
                  : "bg-[var(--ab-warning)]"
              }`}
            />
            Gemini ({ledger?.providers?.gemini?.configured ? ledger.providers.gemini.model : "key unset"})
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--ab-muted)]">
            <span
              className={`w-2 h-2 rounded-full ${
                ledger?.providers?.openai?.configured
                  ? "bg-[var(--ab-positive)]"
                  : "bg-[var(--ab-warning)]"
              }`}
            />
            OpenAI ({ledger?.providers?.openai?.configured ? ledger.providers.openai.model : "key unset"})
          </span>
        </div>
      </div>

      {disagreement && (
        <div className="rounded-lg border border-[var(--ab-warning)]/50 bg-[var(--ab-warning-soft)] p-3.5 text-xs text-[var(--ab-warning)] flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <strong>Cross-Model Disagreement Detected:</strong> Gemini and OpenAI returned
            divergent recommended actions or market regimes. Defaulting to conservative posture.
          </span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`rounded-lg border p-3.5 text-xs flex items-start gap-2.5 ${
            feedback.kind === "ok"
              ? "border-[var(--ab-positive)]/40 bg-[var(--ab-positive-soft)] text-[var(--ab-positive)]"
              : "border-[var(--ab-negative)]/40 bg-[var(--ab-negative-soft)] text-[var(--ab-negative)]"
          }`}
        >
          {feedback.kind === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid xl:grid-cols-[360px_minmax(0,1fr)] gap-5 items-start">
        <section className="ab-panel rounded-lg p-5 space-y-3.5 text-xs">
          <h2 className="font-display font-semibold text-base pb-2 border-b border-[var(--ab-border)]">
            Request Structured Advisory
          </h2>
          <label className="block">
            <span className="text-[var(--ab-muted)]">Provider Route</span>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as "gemini" | "openai" | "both")}
              className="ab-input mt-1 w-full h-9 px-2.5 rounded font-mono"
            >
              <option value="gemini">Google Gemini (gemini-helium)</option>
              <option value="openai">OpenAI (gpt-4o-mini)</option>
              <option value="both">Dual Consensus (Gemini + OpenAI)</option>
            </select>
          </label>
          <label className="block">
            <span className="text-[var(--ab-muted)]">Task Type</span>
            <select
              value={taskType}
              onChange={(e) => setTaskType(e.target.value as TaskType)}
              className="ab-input mt-1 w-full h-9 px-2.5 rounded font-mono"
            >
              <option value="REGIME_REVIEW">REGIME_REVIEW</option>
              <option value="POSITION_REVIEW">POSITION_REVIEW</option>
              <option value="THESIS_EVALUATION">THESIS_EVALUATION</option>
              <option value="RISK_EXPLANATION">RISK_EXPLANATION</option>
              <option value="POST_TRADE_REVIEW">POST_TRADE_REVIEW</option>
            </select>
          </label>
          <label className="block">
            <span className="text-[var(--ab-muted)]">Instrument Epic (optional)</span>
            <input
              type="text"
              value={epic}
              onChange={(e) => setEpic(e.target.value)}
              placeholder="EURUSD"
              className="ab-input mt-1 w-full h-9 px-2.5 rounded font-mono uppercase"
            />
          </label>
          <label className="block">
            <span className="text-[var(--ab-muted)]">Open Position Context (optional)</span>
            <select
              value={positionDealId}
              onChange={(e) => setPositionDealId(e.target.value)}
              className="ab-input mt-1 w-full h-9 px-2.5 rounded font-mono"
            >
              <option value="">None</option>
              {positions.map((p) => (
                <option key={p.dealId} value={p.dealId}>
                  {p.epic} · {p.direction} {p.size}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[var(--ab-muted)]">Operator Context / Question</span>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Describe the thesis or specific risk concern…"
              className="ab-input mt-1 w-full p-2.5 rounded resize-none"
            />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={handleRun}
            className="w-full h-10 rounded-md bg-[var(--ab-accent)] hover:brightness-110 text-white font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <BrainCircuit className="w-4 h-4" />
            {busy ? "Querying Model Gateway…" : "Run Advisory Assessment"}
          </button>
          <p className="text-[11px] text-[var(--ab-muted)] leading-relaxed">
            Configure <code className="font-mono">GEMINI_API_KEY</code> and optional{" "}
            <code className="font-mono">OPENAI_API_KEY</code> in platform Secrets. Missing keys
            fail explicitly without generating mock outputs.
          </p>
        </section>

        <div className="space-y-4">
          {outputs.length > 0 && (
            <div className="grid md:grid-cols-2 gap-4">
              {outputs.map((out) => (
                <div key={out.decisionId} className="ab-panel rounded-lg p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-[var(--ab-border-soft)] pb-2">
                    <div>
                      <span className="font-mono font-semibold uppercase">{out.provider}</span>
                      <span className="ml-2 text-[var(--ab-muted)] font-mono text-[11px]">
                        {out.model} · {out.latencyMs}ms
                      </span>
                    </div>
                    <span className="font-mono text-[var(--ab-accent)] font-semibold">
                      {out.action}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-4 font-mono text-[11px] tabular-nums text-[var(--ab-muted)]">
                    <span>Regime: <strong className="text-[var(--ab-text)]">{REGIME_LABELS[out.marketRegime]}</strong></span>
                    <span>Confidence: <strong className="text-[var(--ab-text)]">{Math.round(out.confidence * 100)}%</strong></span>
                  </div>
                  <ul className="space-y-1 text-[var(--ab-text-secondary)] list-disc list-inside">
                    {out.evidence.map((ev, i) => (
                      <li key={i}>{ev}</li>
                    ))}
                  </ul>
                  <div className="ab-surface rounded p-2.5 text-[11px] space-y-1">
                    <div className="font-mono text-[var(--ab-muted)]">
                      Thesis Valid: {out.riskAssessment.thesisValid ? "YES" : "NO"} · Stop Change:{" "}
                      {out.riskAssessment.recommendedStopChange ? "YES" : "NO"}
                    </div>
                    <p>{out.riskAssessment.notes}</p>
                    <div className="text-[var(--ab-muted)] font-mono">
                      Expires {fmtTime(out.expiresAt)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Persisted AI Audit Ledger */}
          <section className="ab-panel rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold text-sm">Persisted Advisory Ledger</h2>
              <button
                type="button"
                onClick={() => void loadLedger()}
                className="text-[var(--ab-muted)] hover:text-[var(--ab-text)] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
            {!ledger?.requests || ledger.requests.length === 0 ? (
              <p className="text-xs text-[var(--ab-muted)] py-6 text-center">
                No AI advisory requests recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-[var(--ab-border)] text-[11px] font-mono uppercase text-[var(--ab-muted)]">
                      <th className="py-2 pr-3 font-medium">Provider</th>
                      <th className="py-2 pr-3 font-medium">Task</th>
                      <th className="py-2 pr-3 font-medium">Instrument</th>
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2 text-right font-medium">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ab-border-soft)] font-mono text-[11px]">
                    {ledger.requests.map((r) => (
                      <tr key={r.requestId}>
                        <td className="py-2 pr-3 uppercase">{r.provider}</td>
                        <td className="py-2 pr-3">{r.taskType}</td>
                        <td className="py-2 pr-3">{r.instrument ?? "—"}</td>
                        <td
                          className={`py-2 pr-3 ${
                            r.status === "SUCCEEDED"
                              ? "text-[var(--ab-positive)]"
                              : "text-[var(--ab-negative)]"
                          }`}
                        >
                          {r.status}
                        </td>
                        <td className="py-2 text-right text-[var(--ab-muted)]">
                          {fmtTime(r.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
