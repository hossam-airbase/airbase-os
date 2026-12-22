# Contributing

Airbase welcomes quantitative research, engineering proposals, AI/ML experimentation, indicators, strategies, adapters, tests and documentation.

## Collaboration workflow

For early-stage work, contributors may open issues, discussions or pull requests directly. Large architectural changes benefit from a short RFC explaining the problem, options, trade-offs and validation plan. There is no mandatory approval-count policy at this stage.

## Core safety expectations

Changes to risk, authorization, order management, broker integration, position management or persistence must explain failure modes and include tests where practical. Strategies must propose intents; they must not call brokers or bypass the risk gate. Use Decimal for prices, quantities and money.

## Reverse engineering

Study upstream architecture, algorithms, tests and operational behavior. Record the exact upstream commit/tag, license, subsystem examined, observations, Airbase adaptation and independent tests. Do not copy source code without license review and required attribution.

Never commit secrets, API tokens, account statements or personal data.
