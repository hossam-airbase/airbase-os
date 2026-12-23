# 10. Market Data and Instrument Master

## 10.1 Data authority

The instrument master and market data plane normalize multiple providers without manufacturing executable prices. Every value has source, observed time, received time, identity and quality state. Market data used to form or manage an executable plan must be traceable to an authorized broker feed or an explicitly approved historical source.

## 10.2 Quote model

Normalized quote:

```json
{
  "quote_id": "uuid",
  "instrument_id": "canonical-id",
  "provider": "capital_com",
  "provider_instrument_id": "broker-epic",
  "bid": "decimal-string",
  "ask": "decimal-string",
  "provider_timestamp": "ISO-8601",
  "received_at": "ISO-8601",
  "sequence": "optional-provider-sequence",
  "quality": "FRESH|DELAYED|STALE|MISSING|INVALID|RECOVERING",
  "source_payload_hash": "sha256"
}
```

Derived midpoint, mark or display price must be explicitly labelled and never substituted for an executable bid/ask.

## 10.3 Quality states

- `FRESH`: valid and within configured instrument/timeframe freshness threshold.
- `DELAYED`: known delay or timestamp lag beyond preferred threshold; use only for explicitly allowed read-only/research use.
- `STALE`: exceeded executable freshness threshold; block new trade decisions requiring current price.
- `MISSING`: no current observation.
- `INVALID`: schema/price/order/timestamp validation failure.
- `RECOVERING`: stream reconnected but sequence/gap backfill not yet complete.

Freshness thresholds are per instrument and market state; numerical values require measured evidence and configuration. A fresh timestamp does not guarantee correct source semantics.

## 10.4 Validation pipeline

1. Authenticate source and validate schema/version.
2. Map provider epic to canonical instrument ID.
3. Validate positive bid/ask, ask not below bid, valid precision and currency.
4. Validate provider timestamp, receive timestamp and allowed clock skew.
5. Detect out-of-order, duplicate, gap and sequence reset.
6. Check spread/outlier/price movement bounds against configured market conditions.
7. Update stream freshness and publish normalized quote event.
8. Persist required raw/normalized samples and gap markers.
9. On reconnect, backfill missed history and remain RECOVERING until consistency checks pass.

## 10.5 Instrument master schema

At minimum: canonical ID, provider, provider epic, display name, asset class, product type (CFD/underlying/etc.), base/quote currencies, quote precision, tick size, contract size/value, deal-size min/max/step, stop/limit distance rules, margin/leverage, trading hours/calendar, financing/funding, expiry/roll schedule, market status, allowed order types, price source, metadata version, effective date and last verified time.

Store instrument metadata snapshots effective-dated. A metadata change can alter sizing, risk, stop validity or P&L interpretation; it must generate an audit event and force affected strategies/trade plans to revalidate.

## 10.6 Historical synchronization

Maintain sync checkpoints per provider/instrument/timeframe with last complete bar, requested range, gap list, data version and checksum. START retrieves only missing intervals from last durable checkpoint, subject to broker availability and rate limits. Revisions/corrections are stored with source timestamp and revision provenance; do not silently overwrite values used by a prior backtest or decision replay.

Historical availability, granularity, adjustment rules, timezone and retention are `VERIFY_AGAINST_BROKER_SPEC`.

## 10.7 Multi-timeframe and candle semantics

Every bar includes start/end timestamp, timezone, open/high/low/close, volume or tick count where supplied, completed/in-progress flag, source and completeness quality. A strategy must declare whether it consumes completed bars or intrabar updates. No future bar information is exposed before event time. Ensure DST/session boundaries and daylight-saving transitions are tested.

## 10.8 Chart and analytics data

Charts may display quote, bar, indicator, drawing and event overlays. UI caching is not the source of trading truth. User-created drawings are workspace metadata; changing a drawing cannot mutate order risk settings unless an explicit validated action is submitted.

## 10.9 Zero synthetic quote invariant

No synthetic, simulated or interpolated quote may be labelled as live market data. Paper Operations uses authentic broker quotes; Simulation uses historical/replay datasets; any synthetic stress scenario must be visibly labelled and confined to an isolated test/research environment that cannot send broker writes.
