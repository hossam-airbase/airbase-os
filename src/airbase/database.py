import sqlite3
from pathlib import Path


SCHEMA = """
CREATE TABLE IF NOT EXISTS orders (
    order_id TEXT PRIMARY KEY,
    idempotency_key TEXT NOT NULL UNIQUE,
    account_id TEXT NOT NULL,
    environment TEXT NOT NULL,
    instrument TEXT NOT NULL,
    direction TEXT NOT NULL,
    quantity TEXT NOT NULL,
    status TEXT NOT NULL,
    broker_order_id TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
"""


class OrderRepository:
    """SQLite bootstrap repository; PostgreSQL is the production target."""

    def __init__(self, path: str = ":memory:") -> None:
        if path != ":memory:":
            Path(path).parent.mkdir(parents=True, exist_ok=True)
        self.connection = sqlite3.connect(path, check_same_thread=False)
        self.connection.row_factory = sqlite3.Row
        self.connection.executescript(SCHEMA)
        self.connection.commit()

    def get_by_key(self, key: str):
        row = self.connection.execute(
            "SELECT * FROM orders WHERE idempotency_key = ?", (key,)
        ).fetchone()
        return dict(row) if row else None

    def insert_pending(self, row: dict[str, str]) -> None:
        self.connection.execute(
            """INSERT INTO orders
            (order_id, idempotency_key, account_id, environment, instrument,
             direction, quantity, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (row["order_id"], row["idempotency_key"], row["account_id"],
             row["environment"], row["instrument"], row["direction"],
             row["quantity"], row["status"]),
        )
        self.connection.commit()

    def update(self, order_id: str, status: str, broker_order_id: str | None) -> None:
        self.connection.execute(
            "UPDATE orders SET status = ?, broker_order_id = ? WHERE order_id = ?",
            (status, broker_order_id, order_id),
        )
        self.connection.commit()

    def close(self) -> None:
        self.connection.close()
