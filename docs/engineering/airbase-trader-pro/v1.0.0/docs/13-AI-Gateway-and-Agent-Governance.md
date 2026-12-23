# 13. AI Gateway and Agent Governance

## 13.1 Supported initial providers

Initial model-provider connectors are OpenAI ChatGPT and Google Gemini. Each is integrated behind a provider-neutral AI Model Gateway. Provider API keys are stored in a secret manager and never passed to strategies or browser clients.

## 13.2 Permitted responsibilities

AI may assist with:

- natural-language interpretation of validated market and macro context;
- structured regime/market briefings with source references;
- chart-context narrative annotations where the input data is available and time-stamped;
- research literature/code review support and strategy documentation;
- anomaly explanation and operational diagnostic summaries;
- post-mission debrief and natural-language analytics explanations;
- operator queries over authorized platform data, through read-only tools.

AI must not be the sole source for live price, instrument metadata, account state, position state, execution confirmation or risk calculation.

## 13.3 Forbidden permissions

By default, model tools cannot:

- access Capital.com credentials or tokens;
- call broker order, amend, cancel, close or account-write endpoints;
- directly write to OMS, EMS, risk policy, authorization or account mode;
- modify position protection without deterministic ITME + risk authorization;
- activate, deploy or promote a strategy to LIVE;
- change risk ceilings, kill-switch reset state or environment routing;
- invoke arbitrary shell, unrestricted network or production database tools.

Any future exception requires a dedicated ADR, threat model and owner approval. The default is no exception.

## 13.4 AI Gateway responsibilities

The subsystem inventory includes an **AI Agent Registry**, **Agent Lifecycle Manager**, **Model Registry**, **Model Versioning**, **Inference Gateway**, **Context Manager**, **Agent Communication Protocol**, **Tool/Function Permission System**, **AI Decision Logging**, **AI Evaluation Framework**, **Model Drift Monitoring**, **Human Approval Workflow** and **AI Safety/Risk Guardrails**. These are logical capabilities; they need not be separate services in the initial deployment.

- Provider/model registry, provider health and capability declarations.
- Request templates, prompt versions and bounded context assembly.
- Schema-constrained output validation and semantic validation.
- Timeout, retry, token/context budget, rate limit and cost budget.
- Provider routing/fallback with clear model identity and version.
- Refusal/incomplete/error handling and safe fallback.
- PII/secrets redaction and data classification policy.
- Full audit of input references, output, provider/model, latency and schema version.
- Evaluation harness for factuality, consistency, refusal, robustness and domain-specific usefulness.

## 13.5 Structured advisory output

Example:

```json
{
  "assessment_id": "uuid",
  "as_of": "ISO-8601",
  "instrument_id": "canonical-id",
  "regime_hypothesis": "SIDEWAYS_CONSOLIDATION",
  "observations": [
    {"claim": "...", "evidence_refs": ["market-event-id"], "confidence": 0.0}
  ],
  "risks": ["..."],
  "uncertainties": ["..."],
  "recommended_review": "NO_CHANGE",
  "disclaimer": "Advisory only; not execution authority."
}
```

Schema validity is not factual validity. Reject unknown evidence IDs, stale timestamps, unsupported instrument references or outputs that attempt to smuggle commands into advisory fields. UI must label AI-generated text and link it to input evidence.

## 13.6 Model routing and resilience

Use task-based routing with model allowlists, cost/time budgets and fallback policy. If one provider fails, either route to an approved alternate model with an explicit provenance marker or continue without AI. A model outage must not block deterministic OMS, risk, reconciliation or ITME.

## 13.7 Evaluation and governance

Before release, curate benchmark cases for stale data, contradictory evidence, false certainty, prompt injection, refusal, malformed JSON, unavailable data, account confusion and attempts to request unauthorized actions. Track schema compliance, factual evidence citation, calibration, latency, cost and operator usefulness. Model/version changes require regression evaluation and change record.

## 13.8 Prompt injection and untrusted content

Market news, web pages, uploaded strategy code, broker text and user-generated content are untrusted data. Treat them as data, not privileged instructions. The model receives only the minimum content necessary, no secrets and no control-plane credentials. Tool allowlists must be enforced outside the model. Outputs are parsed as data and independently authorized.

## 13.9 AI audit

Record provider/model/deployment, request purpose, prompt/template hash, structured input references, input redaction manifest, schema version, raw and parsed response as policy permits, refusal/incomplete/error, output validator result, latency, token/cost metadata and downstream use. AI logs must not leak secrets or sensitive account identifiers.


## 13.10 Provider contract references

- OpenAI Structured Outputs: <https://developers.openai.com/api/docs/guides/structured-outputs>. Schema-constrained output improves syntactic adherence but does not replace semantic/evidence validation; handle refusal, incomplete responses, timeout and API errors.
- Gemini structured outputs: <https://ai.google.dev/gemini-api/docs/structured-output>. Validate the exact supported JSON Schema subset and model behavior for the pinned API/model version.

Provider behavior changes; pin model/API versions where available and rerun the AI evaluation set before a provider/model rollout.
