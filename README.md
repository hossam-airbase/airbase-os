# Airbase OS

**An open-source, risk-first operating system for automated trading research and execution.**

Airbase is intended to combine quantitative research, reusable indicators and strategies, portfolio-level risk controls, broker connectivity, and continuous position supervision.

> **Safety notice:** Airbase is in foundational development. It is not production-ready and must not be connected to a real-money account. No strategy or system can guarantee profits or uninterrupted capital growth.

## Project principles

1. Capital preservation precedes trade frequency.
2. Strategies propose trade intents; independent risk controls authorize or reject them.
3. Order management and broker reconciliation are separate from strategy logic.
4. Expiry of permission to open new positions must not silently interrupt management of existing positions.
5. Broker state is authoritative for actual orders, fills, positions and account status.
6. AI supports research and decision-making but cannot bypass deterministic risk controls.
7. Research, backtesting and live execution must share explicit, testable semantics.

## Development status

The repository is in its foundation phase. TDP-001 Phase 2 adds SQLAlchemy persistence with a PostgreSQL production target, atomic order/outbox writes, payload-aware idempotency, and simulated-broker reconciliation. CI validates SQLite unit tests and a PostgreSQL integration path. This remains a development foundation, not a production trading system.

Production foundation under development:
- Python domain/core services; evaluate Rust only where profiling justifies it.
- PostgreSQL as the production system of record.
- Event-driven contracts and transactional outbox.
- Broker adapters behind stable interfaces.
- Isolated strategy runtime.
- Versioned indicator and strategy libraries.
- Independent risk, OMS, reconciliation and position-management domains.
- Explicit demo/live account identity and live-entry authorization.

## Contributing

We welcome research, implementation proposals, AI/quantitative ideas, tests, documentation and independent review. See [CONTRIBUTING.md](CONTRIBUTING.md).

The project will keep collaboration accessible during its foundation phase. Changes affecting capital safety, authorization, broker execution or data integrity should include tests and clear technical rationale, without unnecessary process barriers.

## Security

Never commit credentials, API tokens, personal account data or live trading records. See [SECURITY.md](SECURITY.md).

## License

Apache-2.0. See [LICENSE](LICENSE).
