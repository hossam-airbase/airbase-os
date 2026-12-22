"""Durable entry kill switch and atomic account exposure reservations."""
from __future__ import annotations
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4
from sqlalchemy import Column, DateTime, MetaData, Numeric, String, Table, UniqueConstraint, Uuid, insert, select, update, func
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

metadata = MetaData()

dispatch_fences = Table("risk_dispatch_fences", metadata,
    Column("account_id", String(128), primary_key=True),
    Column("environment", String(16), primary_key=True),
    Column("idempotency_key", Uuid(as_uuid=False), primary_key=True),
    Column("decision", String(32), nullable=False),
    Column("decided_at", DateTime(timezone=True), nullable=False),
    Column("reason", String(1000), nullable=False))
protective_exit_fences = Table("risk_protective_exit_fences", metadata,
    Column("account_id", String(128), primary_key=True),
    Column("environment", String(16), primary_key=True),
    Column("idempotency_key", Uuid(as_uuid=False), primary_key=True),
    Column("order_id", Uuid(as_uuid=False), nullable=False),
    Column("decision", String(16), nullable=False),
    Column("decided_at", DateTime(timezone=True), nullable=False))

account_locks = Table("risk_account_locks", metadata,
    Column("account_id", String(128), primary_key=True),
    Column("environment", String(16), primary_key=True),
    Column("created_at", DateTime(timezone=True), nullable=False))
kill_switches = Table("risk_kill_switches", metadata,
    Column("account_id", String(128), primary_key=True),
    Column("environment", String(16), primary_key=True),
    Column("active", String(5), nullable=False),
    Column("reason", String(1000), nullable=False),
    Column("updated_at", DateTime(timezone=True), nullable=False),
    Column("updated_by", String(128), nullable=False))
reservations = Table("risk_exposure_reservations", metadata,
    Column("reservation_id", Uuid(as_uuid=False), primary_key=True),
    Column("account_id", String(128), nullable=False),
    Column("environment", String(16), nullable=False),
    Column("instrument", String(64), nullable=False),
    Column("idempotency_key", Uuid(as_uuid=False), nullable=False),
    Column("notional", Numeric(28,12), nullable=False),
    Column("status", String(40), nullable=False),
    Column("expires_at", DateTime(timezone=True), nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("order_id", Uuid(as_uuid=False)),
    UniqueConstraint("account_id","environment","idempotency_key",name="uq_risk_reservation_idempotency"))

class ReservationLimitExceeded(RuntimeError):
    pass

def _as_utc(value):
    """Normalize DB-returned timestamps; SQLite drops timezone metadata."""
    if value is None:
        return None
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)

class DurableRiskStore:
    def __init__(self, engine):
        self.engine=engine
        metadata.create_all(engine)

    def set_kill_switch(self, *args, **kwargs):
        raise PermissionError(
            "UNAUTHENTICATED_SAFETY_MUTATION_DISABLED: use AuditedSafetyController"
        )

    def authorize_dispatch(self, payload):
        """Linearize a new broker submission against kill-switch activation."""
        account_id, environment = payload["account_id"], payload["environment"]
        key, now = payload["idempotency_key"], datetime.now(timezone.utc)
        dialect=self.engine.dialect.name
        with self.engine.begin() as conn:
            lock_values=dict(account_id=account_id,environment=environment,created_at=now)
            if dialect=="postgresql":
                conn.execute(pg_insert(account_locks).values(**lock_values).on_conflict_do_nothing())
            elif dialect=="sqlite":
                conn.execute(sqlite_insert(account_locks).values(**lock_values).on_conflict_do_nothing())
            lock_stmt=select(account_locks.c.account_id).where(
                account_locks.c.account_id==account_id,
                account_locks.c.environment==environment)
            if dialect=="postgresql":
                lock_stmt=lock_stmt.with_for_update()
            conn.execute(lock_stmt).one()
            prior=conn.execute(select(dispatch_fences).where(
                dispatch_fences.c.account_id==account_id,
                dispatch_fences.c.environment==environment,
                dispatch_fences.c.idempotency_key==key)).mappings().first()
            if prior:
                # A previous authorization may have reached the broker before a crash.
                # Never blindly resubmit; hand the order to broker reconciliation.
                return "UNCERTAIN"
            active=conn.execute(select(kill_switches.c.active).where(
                kill_switches.c.account_id==account_id,
                kill_switches.c.environment==environment)).scalar_one_or_none()=="true"
            hold=conn.execute(select(reservations).where(
                reservations.c.account_id==account_id,
                reservations.c.environment==environment,
                reservations.c.idempotency_key==key)).mappings().first()
            expired_or_inactive=False
            if not active and hold is not None:
                if hold["status"]=="ACTIVE" and _as_utc(hold["expires_at"])<=now:
                    conn.execute(update(reservations).where(
                        reservations.c.reservation_id==hold["reservation_id"]
                    ).values(status="EXPIRED"))
                    expired_or_inactive=True
                elif hold["status"]!="ACTIVE":
                    expired_or_inactive=True
            decision=("BLOCKED" if active else
                      "BLOCKED_RESERVATION" if expired_or_inactive else "AUTHORIZED")
            reason=("DURABLE_KILL_SWITCH_ACTIVE" if active else
                    "EXPOSURE_RESERVATION_EXPIRED_OR_INACTIVE" if expired_or_inactive else
                    "PRE_DISPATCH_CHECK_PASSED")
            conn.execute(insert(dispatch_fences).values(
                account_id=account_id,environment=environment,idempotency_key=key,
                decision=decision,decided_at=now,reason=reason))
            if decision=="AUTHORIZED" and hold is not None:
                conn.execute(update(reservations).where(
                    reservations.c.reservation_id==hold["reservation_id"],
                    reservations.c.status=="ACTIVE").values(
                        status="SUBMITTING", order_id=payload["order_id"]))
            return decision

    def protective_dispatch_status(self, payload):
        """Read whether a prior protective submission crossed its durable fence."""
        with self.engine.connect() as conn:
            prior = conn.execute(select(protective_exit_fences).where(
                protective_exit_fences.c.account_id == payload["account_id"],
                protective_exit_fences.c.environment == payload["environment"],
                protective_exit_fences.c.idempotency_key == payload["idempotency_key"],
            )).mappings().first()
        if prior is None:
            return "NEW"
        if prior["order_id"] != payload["order_id"]:
            raise ValueError("Protective dispatch idempotency key conflicts with another order.")
        return "UNCERTAIN"

    def authorize_protective_dispatch(self, payload):
        """Durably fence a protective broker submission without consulting entry kill switch."""
        account_id, environment = payload["account_id"], payload["environment"]
        key, now = payload["idempotency_key"], datetime.now(timezone.utc)
        dialect = self.engine.dialect.name
        with self.engine.begin() as conn:
            lock_values = dict(account_id=account_id, environment=environment, created_at=now)
            if dialect == "postgresql":
                conn.execute(pg_insert(account_locks).values(**lock_values).on_conflict_do_nothing())
            elif dialect == "sqlite":
                conn.execute(sqlite_insert(account_locks).values(**lock_values).on_conflict_do_nothing())
            else:
                raise RuntimeError("Unsupported protective dispatch database dialect.")
            lock_stmt = select(account_locks.c.account_id).where(
                account_locks.c.account_id == account_id,
                account_locks.c.environment == environment)
            if dialect == "postgresql":
                lock_stmt = lock_stmt.with_for_update()
            conn.execute(lock_stmt).one()
            prior = conn.execute(select(protective_exit_fences).where(
                protective_exit_fences.c.account_id == account_id,
                protective_exit_fences.c.environment == environment,
                protective_exit_fences.c.idempotency_key == key,
            )).mappings().first()
            if prior is not None:
                if prior["order_id"] != payload["order_id"]:
                    raise ValueError("Protective dispatch idempotency key conflicts with another order.")
                return "UNCERTAIN"
            conn.execute(insert(protective_exit_fences).values(
                account_id=account_id, environment=environment,
                idempotency_key=key, order_id=payload["order_id"],
                decision="AUTHORIZED", decided_at=now,
            ))
        return "AUTHORIZED"

    def release_reservation_for_order(self, account_id, environment, idempotency_key):
        with self.engine.begin() as conn:
            result=conn.execute(update(reservations).where(
                reservations.c.account_id==account_id,
                reservations.c.environment==environment,
                reservations.c.idempotency_key==idempotency_key,
                reservations.c.status=="ACTIVE").values(status="RELEASED"))
        return result.rowcount==1

    def associate_order(self, reservation_id, order_id):
        with self.engine.begin() as conn:
            result=conn.execute(update(reservations).where(
                reservations.c.reservation_id==reservation_id,
                reservations.c.status=="ACTIVE").values(order_id=order_id))
        return result.rowcount==1

    def kill_switch_active(self, account_id, environment):
        with self.engine.connect() as conn:
            value=conn.execute(select(kill_switches.c.active).where(
                kill_switches.c.account_id==account_id,
                kill_switches.c.environment==environment)).scalar_one_or_none()
        return value=="true"

    def reserve_exposure(self, account_id, environment, instrument, idempotency_key,
                         notional: Decimal, available_headroom: Decimal, ttl_seconds=300):
        if not all((account_id,environment,instrument,idempotency_key)):
            raise ValueError("Reservation scope and idempotency key are required.")
        if notional<=0 or available_headroom<0 or ttl_seconds<=0:
            raise ValueError("Invalid reservation amount, headroom or TTL.")
        now=datetime.now(timezone.utc)
        dialect=self.engine.dialect.name
        rid=str(uuid4())
        with self.engine.begin() as conn:
            vals=dict(account_id=account_id,environment=environment,created_at=now)
            if dialect=="postgresql":
                conn.execute(pg_insert(account_locks).values(**vals).on_conflict_do_nothing())
            elif dialect=="sqlite":
                conn.execute(sqlite_insert(account_locks).values(**vals).on_conflict_do_nothing())
            else:
                if not conn.execute(select(account_locks.c.account_id).where(
                    account_locks.c.account_id==account_id,
                    account_locks.c.environment==environment)).first():
                    conn.execute(insert(account_locks).values(**vals))
            stmt=select(account_locks.c.account_id).where(
                account_locks.c.account_id==account_id,
                account_locks.c.environment==environment)
            if dialect=="postgresql":
                stmt=stmt.with_for_update()
            conn.execute(stmt).one()
            prior=conn.execute(select(reservations).where(
                reservations.c.account_id==account_id,
                reservations.c.environment==environment,
                reservations.c.idempotency_key==idempotency_key)).mappings().first()
            if prior:
                if Decimal(prior["notional"])!=notional or prior["instrument"]!=instrument:
                    raise ValueError("Reservation idempotency key payload conflict.")
                if (prior["status"] in ("ACTIVE", "SUBMITTING", "PARTIALLY_FILLED",
                                    "SETTLED_PENDING_RECONCILIATION", "SETTLEMENT_EXCEPTION")
                    and (prior["status"] != "ACTIVE" or _as_utc(prior["expires_at"])>now)):
                    return prior["reservation_id"]
                raise ReservationLimitExceeded("Prior reservation is no longer active.")
            conn.execute(update(reservations).where(
                reservations.c.account_id==account_id,
                reservations.c.environment==environment,
                reservations.c.status=="ACTIVE",
                reservations.c.expires_at<=now).values(status="EXPIRED"))
            held=conn.execute(select(func.coalesce(func.sum(reservations.c.notional),0)).where(
                reservations.c.account_id==account_id,
                reservations.c.environment==environment,
                reservations.c.status.in_(["ACTIVE", "SUBMITTING", "PARTIALLY_FILLED",
                    "SETTLED_PENDING_RECONCILIATION", "SETTLEMENT_EXCEPTION"]))).scalar_one()
            if Decimal(held)+notional>available_headroom:
                raise ReservationLimitExceeded("Concurrent reservations exceed exposure headroom.")
            conn.execute(insert(reservations).values(
                reservation_id=rid,account_id=account_id,environment=environment,
                instrument=instrument,idempotency_key=idempotency_key,notional=notional,
                status="ACTIVE",expires_at=now+timedelta(seconds=ttl_seconds),created_at=now))
        return rid

    def release_reservation(self, reservation_id, status="RELEASED"):
        if status not in ("RELEASED","CONSUMED"):
            raise ValueError("Invalid terminal reservation status.")
        with self.engine.begin() as conn:
            result=conn.execute(update(reservations).where(
                reservations.c.reservation_id==reservation_id,
                reservations.c.status=="ACTIVE").values(status=status))
        return result.rowcount==1
