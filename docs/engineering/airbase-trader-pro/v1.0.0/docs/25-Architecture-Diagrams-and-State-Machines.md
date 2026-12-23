# 25. Architecture Diagrams and State Machines

This document provides reference diagrams to accompany the component specifications. These are logical contracts; deployment details may vary, but authority boundaries must remain.

## 25.1 Market-to-order sequence

```mermaid
sequenceDiagram
    participant Feed as Capital.com Market Feed
    participant MD as Market Data / Quality
    participant Strat as Strategy Runtime
    participant Gate as Trade Intent Gateway
    participant Risk as Risk Authority
    participant Res as Reservation Ledger
    participant OMS as OMS / EMS
    participant Broker as Capital.com API
    participant Recon as Reconciliation
    participant ITME as ITME

    Feed->>MD: Bid/ask update + timestamp
    MD->>MD: Validate source, precision, freshness, sequence
    MD-->>Strat: Canonical quote/features event
    Strat->>Gate: TradeIntent (versioned, expires)
    Gate->>Gate: Validate schema, mission, mode, strategy, instrument
    Gate->>Risk: Evaluate canonical trade plan
    Risk->>Risk: Platform → Portfolio → Strategy → Trade checks
    Risk-->>Res: Approved plan + risk budget
    Res->>Res: Atomic reserve against plan hash
    Res-->>OMS: Reservation ID + expiry
    OMS->>OMS: Persist intent/idempotency/outbox
    OMS->>Broker: Authorized broker order request
    Broker-->>OMS: Acknowledgement / rejection / timeout
    OMS->>Recon: Verify order/deal state
    Recon->>Broker: Read broker account/orders/deals/positions
    Broker-->>Recon: Broker-confirmed state
    Recon-->>OMS: Reconciled order/position state
    OMS-->>ITME: Confirmed open position + fill details
    ITME->>Risk: Protective/management action request
    Risk-->>OMS: Validated action and permission
```

## 25.2 Unknown-order recovery

```mermaid
sequenceDiagram
    participant OMS
    participant Broker
    participant Recon
    participant Risk
    OMS->>OMS: Persist SUBMISSION_PENDING
    OMS->>Broker: Submit order
    Note over Broker,OMS: Connection times out; acceptance is uncertain
    OMS->>OMS: Mark UNKNOWN; hold idempotency and reservation
    OMS-->>Risk: Block duplicate / related new exposure
    Recon->>Broker: Query order, deals, positions and account state
    alt Broker confirms accepted/fill
        Broker-->>Recon: Order/deal reference and state
        Recon-->>OMS: Resolve to ACKNOWLEDGED/PARTIAL/FILLED
        OMS->>Risk: Commit actual exposure; release remainder
    else Broker confirms not accepted
        Broker-->>Recon: No matching broker order/deal, within reliable lookup scope
        Recon-->>OMS: Resolve rejection/not-submitted with evidence
        OMS->>Risk: Release reservation
    else Broker state remains ambiguous
        Broker-->>Recon: Incomplete or inconsistent response
        Recon-->>OMS: Keep UNKNOWN / RECONCILIATION_REQUIRED
        OMS->>Risk: Continue blocking
    end
```

## 25.3 ITME position management loop

```mermaid
flowchart TD
    A[Broker-confirmed position snapshot] --> B{Quote and state fresh?}
    B -- No --> C[Block new exposure and unsafe adjustment]
    C --> D[Reconnect / reconcile / alert]
    B -- Yes --> E[Re-evaluate thesis, regime, P&L and portfolio risk]
    E --> F{Hard risk or invalidation trigger?}
    F -- Yes --> G[Risk-authorized reduce or exit]
    F -- No --> H{Protection should tighten?}
    H -- Yes --> I[Build canonical stop/partial plan]
    H -- No --> J[HOLD / monitor on bounded cadence]
    I --> K[Validate broker constraints + risk]
    K --> L[Submit through OMS]
    L --> M[Broker confirmation and re-read]
    M --> N{Protection/position confirmed?}
    N -- Yes --> O[Update position + Black Box]
    N -- No --> P[UNKNOWN / unprotected incident / fallback]
    G --> M
    J --> E
    O --> E
```

## 25.4 Mode and environment separation

```mermaid
flowchart LR
    subgraph Mode[Trading Operating Mode]
      S[SURVEILLANCE]
      SIM[SIMULATION]
      P[PAPER_OPERATIONS]
      A[ASSISTED]
      AU[AUTONOMOUS]
    end
    subgraph Account[Broker Account Environment]
      D[DEMO]
      L[LIVE]
      N[Not Connected]
    end
    subgraph Auth[Execution Authorization]
      X[No Write Authority]
      E[Per-Trade Clearance]
      T[Scoped Standing Authority]
    end
    S --> X
    SIM --> X
    P --> X
    A --> E
    AU --> T
    D -. selected account .- E
    D -. selected account .- T
    L -. selected account .- E
    L -. selected account .- T
    N -. any mode requiring broker .- X
```

The diagram is conceptual: `ASSISTED`/`AUTONOMOUS` also require server-side account/environment resolution, authorization, risk and reservation. SIM/PAPER must not be given broker write capabilities even if a LIVE account is configured elsewhere.

## 25.5 Platform lifecycle state diagram

```mermaid
stateDiagram-v2
  [*] --> OFFLINE
  OFFLINE --> STARTING: START
  STARTING --> SYNCHRONIZING: dependencies loaded
  SYNCHRONIZING --> VALIDATING: account/history/state fetched
  VALIDATING --> READY: all readiness checks pass
  READY --> MONITORING: read/observe enabled
  MONITORING --> MANAGING: position supervision enabled
  MANAGING --> TRADING: entries separately authorized
  TRADING --> MANAGING: new entries disabled
  MONITORING --> STOPPING: OFFLINE request
  MANAGING --> STOPPING: approved handoff / no active positions
  TRADING --> STOPPING: stop entries and apply shutdown policy
  STARTING --> DEGRADED: dependency failure
  SYNCHRONIZING --> DEGRADED: unreconciled state
  VALIDATING --> DEGRADED: gate failure
  MONITORING --> DEGRADED: critical dependency lost
  MANAGING --> DEGRADED: management degraded
  TRADING --> DEGRADED: execution safety failure
  DEGRADED --> RECOVERING: recovery initiated
  RECOVERING --> SYNCHRONIZING: state reload
  STOPPING --> OFFLINE: shutdown barrier passed
```

## 25.6 Deployment topology (initial target)

```mermaid
flowchart TB
  UI[Web Workstation] --> EDGE[HTTPS API Gateway]
  EDGE --> API[Application API]
  API --> PG[(PostgreSQL)]
  API --> AUTH[Identity Provider / OIDC]
  API --> VAULT[Secret Manager]
  API --> BUS[Outbox / Event Dispatcher]
  BUS --> MD[Market Data Worker]
  BUS --> TR[Trading + OMS/ITME Worker]
  BUS --> ANA[Analytics / Research Workers]
  MD --> CAP[Capital.com Read Adapter]
  TR --> CAPW[Capital.com Execution Adapter]
  STRAT[Isolated Strategy Workers] --> API
  API --> OBJ[(Object Storage / Artifacts)]
  OBS[Metrics / Logs / Traces / Alerts] --- API
  OBS --- MD
  OBS --- TR
```

Production deployment must additionally enforce network segmentation, separate DEMO/LIVE secret identities and a hard denial of broker-write routes from PAPER/SIM workloads.
