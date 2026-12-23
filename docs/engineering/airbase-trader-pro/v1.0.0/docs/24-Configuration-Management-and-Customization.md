# 24. Configuration Management and User Customization

## 24.1 Objective

Users should be able to customize permitted platform, workspace, indicator, strategy and alert settings without weakening mandatory safety controls. Configuration is versioned, validated, auditable and recoverable. “Restore default settings” and “restore original component source” are different operations.

## 24.2 Configuration hierarchy

Recommended resolution order (most specific wins only where the setting is explicitly overrideable):

1. immutable platform safety invariants;
2. environment profile (development, test, DEMO, LIVE);
3. broker/account capability and compliance restrictions;
4. operator-approved platform policy;
5. portfolio/account profile;
6. strategy profile and versioned parameters;
7. mission-specific limits within the parent risk envelope;
8. personal UI/workspace preferences.

No lower-level configuration can override an upper-level restriction. Broker and instrument constraints are not user preferences. A strategy cannot raise its own budget. UI preferences cannot affect server-side authorization.

## 24.3 Configuration categories

| Category | Examples | Editable by | Safety boundary |
|---|---|---|---|
| Platform lifecycle | resource profile, worker enablement, maintenance windows | owner/admin | cannot bypass health/readiness gates |
| Broker connectivity | selected account, stream priorities, reconnect policy | owner/admin | secrets remain in vault; environment is server-bound |
| Trading mode | SURVEILLANCE/SIM/PAPER/ASSISTED/AUTO | authorized operator | server-side transition policy; AUTO/LIVE needs explicit authority |
| Risk policy | loss caps, exposure, max positions, buffers | owner with step-up | versioned approval; no strategy-level override |
| Strategy parameters | indicator periods, threshold, filters, holding constraints | strategy owner/operator | schema bounds; test and artifact versioning |
| Indicator parameters | periods, sources, smoothing | user/strategy owner | parameter validation and warm-up checks |
| Data | symbols, timeframes, retention preferences | user/admin | provider availability and API limits dominate |
| Workspace | chart layout, panels, drawings, watchlists | user | no direct execution permission |
| Notifications | audio category, mute window, channels | user/admin | security and critical risk alarms cannot be suppressed below policy |
| AI | provider preference, model route, token/cost budgets | admin | no permission expansion or model-controlled risk |

## 24.4 Typed configuration contract

Every setting declares stable key, description, data type, default, allowed range/enum, owner, sensitivity, scope, override policy, effective date, version, validation function and migration policy. Secrets are references to a secret vault, not values embedded in configuration JSON.

## 24.5 Versioning and activation

- Every change creates an immutable configuration revision and a diff.
- Validate schema, cross-field constraints, account/instrument compatibility and risk invariants before activation.
- Require approval for safety-critical changes; apply step-up verification for live risk and authorization settings.
- Activation emits an audit event with actor, before/after version, reason and scope.
- Strategy or UI changes can be staged; risk-critical changes require explicit activation and affected mission revalidation.
- Rollback selects a previous approved version; never delete the superseded revision.
- Active positions retain the exact risk/management policy version with which they were opened unless a separately approved migration is applied.

## 24.6 Restore operations

**Restore default parameters:** resets a component's user parameters to the versioned system defaults while preserving its installed source/version. Requires preview and confirmation if a live strategy depends on the component.

**Restore original built-in source:** restores the signed built-in implementation from the registry, creating a new immutable deployment/version. It does not silently overwrite custom code or the artifact managing an active mission.

**Restore configuration profile:** rolls the selected profile back to a prior revision. It must preserve audit history and validate compatibility with the current system version.

## 24.7 Workspace customization

Users can persist 1x1, 2x1 and 2x2 chart layouts, panel sizes, watchlists, timeframes, indicator overlays, drawings and color/accessibility preferences. Workspace export/import uses a schema-versioned JSON document. Import is validated for known symbols, supported indicators, size limits and unsafe URLs. Drawings remain visual annotations unless the user explicitly invokes an order/mission workflow with separate risk validation.

## 24.8 Safe default behavior

Defaults are conservative and explicit. The source documents do not define numeric risk thresholds; therefore this package does not invent them. Before any trading mode that permits writes, the operator must configure and approve numeric limits. Missing required settings block trading. Unknown settings are rejected or ignored only according to a documented backward-compatibility policy; they must never expand permissions.
