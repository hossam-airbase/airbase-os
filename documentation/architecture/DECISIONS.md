# Initial Architecture Decisions

- Begin as a modular monolith with explicit bounded contexts and ports/adapters.
- Strategies propose trade intents; independent risk controls authorize or reject; OMS submits; broker confirms.
- Broker state is authoritative for actual orders, fills, positions and account status.
- Seven-business-day live entry authorization is independent of open-position management authority.
- Simulated broker first; Capital.com adapter only after current broker contracts are verified.
- PostgreSQL is the production system-of-record target; SQLite is a local bootstrap adapter.
- AI may support research and analysis but cannot bypass deterministic risk controls.
- Public collaboration is encouraged; core safety decisions are documented and reviewed without unnecessary process barriers.
