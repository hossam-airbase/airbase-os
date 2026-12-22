# Live Authorization and Capital Management Policy

## Independent permissions

### Live Entry Authorization
- Granted by one explicit user confirmation after server-side preflight.
- Bound to a verified LIVE account and approved risk-policy version.
- Valid for seven business days.
- Permits new live entries only while valid.
- Expiry blocks new entries; it does not cancel or disable management of existing positions.

### Open-Position Management Authority
- Established as part of the approved live-trading mandate.
- Not subject to the seven-business-day entry authorization expiry.
- Remains active while managed positions remain open, subject to broker access, account permissions, service availability and safety controls.
- Permits policy-bounded monitoring, protective adjustments and exits, but not new entries after entry authorization expires.

The two permissions must have separate state machines and persisted records.

## One-click grant

Before displaying the grant action, backend preflight must verify the user permission, broker account identity and LIVE environment, account status, trading permissions, current risk policy, system readiness, broker connectivity and position-management capabilities.

The user sees the verified account, real-money warning, validity period and exact expiry. One explicit confirmation creates an auditable server-side grant. No repeated confirmation is required during its validity unless account identity, security posture or approved risk policy materially changes.

## Seven-business-day calculation

Use an explicitly selected, versioned business calendar and timezone. Exclude weekends and configured public holidays. The grant date is not counted; expiry occurs at the same local clock time on the seventh business day following the grant date. Persist UTC expiry and the calendar identifier/version used. Do not silently recalculate existing grants after calendar updates.

## Expiry and continuity

At entry authorization expiry:
1. Reject new live entry intents.
2. Continue permitted supervision and exit actions for existing positions.
3. Preserve and verify broker-side protective orders.
4. Notify the user that new-entry authorization has expired.
5. Continue position management until positions are flat or a separate safety condition requires intervention.

A broker/network/service outage must mark management DEGRADED. Never claim active supervision when the system cannot observe or act. Revocation and security incidents block new entries and invoke a separately defined open-position safety policy. Software cannot guarantee continuity through broker or network outages.

## Capital Preservation and Growth Engine

Optimize for risk-adjusted net capital growth, not trade count or raw win rate. No algorithm can guarantee profits.

Required capabilities include equity attribution, drawdown controls, strategy expectancy/degradation monitoring, transaction-cost analysis, portfolio/correlation exposure, regime suitability, profit-protection supervision, capital-plateau detection and controlled trading pauses.

A plateau triggers diagnosis, not forced trading. A pause in new entries must not automatically pause management of existing positions.
