/**
 * Dual-Mode Unified Clock (inspired by NautilusTrader's Clock abstraction).
 * Provides exact semantic parity between deterministic historical simulation (TestClock)
 * and real-time live execution (LiveClock).
 */

export interface ClockTimerEvent {
  name: string;
  dueTimeMs: number;
  intervalMs?: number;
  callback: (nowMs: number, name: string) => void;
}

export interface KernelClock {
  readonly mode: "TEST" | "LIVE";
  nowMs(): number;
  nowIso(): string;
  setTimeAlert(name: string, dueTimeMs: number, callback: (nowMs: number, name: string) => void): void;
  setTimer(name: string, intervalMs: number, callback: (nowMs: number, name: string) => void): void;
  cancelTimer(name: string): boolean;
}

/**
 * Deterministic simulation clock driven strictly by historical event timestamps.
 * Never reads Date.now() — repeated runs with identical inputs produce identical timestamps.
 */
export class TestClock implements KernelClock {
  readonly mode = "TEST" as const;
  private currentTimeMs: number;
  private timers: Map<string, ClockTimerEvent> = new Map();

  constructor(initialTimeMs = 0) {
    this.currentTimeMs = initialTimeMs;
  }

  nowMs(): number {
    return this.currentTimeMs;
  }

  nowIso(): string {
    return new Date(this.currentTimeMs).toISOString();
  }

  setTimeAlert(
    name: string,
    dueTimeMs: number,
    callback: (nowMs: number, name: string) => void,
  ): void {
    this.timers.set(name, { name, dueTimeMs: Math.max(this.currentTimeMs, dueTimeMs), callback });
  }

  setTimer(
    name: string,
    intervalMs: number,
    callback: (nowMs: number, name: string) => void,
  ): void {
    const safeInterval = Math.max(1, intervalMs);
    this.timers.set(name, {
      name,
      dueTimeMs: this.currentTimeMs + safeInterval,
      intervalMs: safeInterval,
      callback,
    });
  }

  cancelTimer(name: string): boolean {
    return this.timers.delete(name);
  }

  /**
   * Advances simulation clock monotonically to `targetTimeMs`, firing any due
   * timers in strict chronological + lexicographic name order for determinism.
   */
  advanceTo(targetTimeMs: number): number {
    if (targetTimeMs < this.currentTimeMs) {
      return 0;
    }
    let fired = 0;
    // Process due timers chronologically until no timer is due <= targetTimeMs
    while (true) {
      const due = Array.from(this.timers.values())
        .filter((t) => t.dueTimeMs <= targetTimeMs)
        .sort((a, b) => (a.dueTimeMs !== b.dueTimeMs ? a.dueTimeMs - b.dueTimeMs : a.name.localeCompare(b.name)));

      if (due.length === 0) break;
      const next = due[0];
      this.currentTimeMs = next.dueTimeMs;

      if (next.intervalMs) {
        this.timers.set(next.name, {
          ...next,
          dueTimeMs: next.dueTimeMs + next.intervalMs,
        });
      } else {
        this.timers.delete(next.name);
      }
      next.callback(this.currentTimeMs, next.name);
      fired += 1;
    }

    this.currentTimeMs = targetTimeMs;
    return fired;
  }

  reset(initialTimeMs = 0): void {
    this.currentTimeMs = initialTimeMs;
    this.timers.clear();
  }
}

/**
 * Wall-clock implementation for live trading parity.
 */
export class LiveClock implements KernelClock {
  readonly mode = "LIVE" as const;
  private handles: Map<string, ReturnType<typeof setTimeout> | ReturnType<typeof setInterval>> = new Map();

  nowMs(): number {
    return Date.now();
  }

  nowIso(): string {
    return new Date().toISOString();
  }

  setTimeAlert(
    name: string,
    dueTimeMs: number,
    callback: (nowMs: number, name: string) => void,
  ): void {
    this.cancelTimer(name);
    const delay = Math.max(0, dueTimeMs - Date.now());
    const h = setTimeout(() => {
      this.handles.delete(name);
      callback(Date.now(), name);
    }, delay);
    this.handles.set(name, h);
  }

  setTimer(
    name: string,
    intervalMs: number,
    callback: (nowMs: number, name: string) => void,
  ): void {
    this.cancelTimer(name);
    const h = setInterval(() => callback(Date.now(), name), Math.max(10, intervalMs));
    this.handles.set(name, h);
  }

  cancelTimer(name: string): boolean {
    const h = this.handles.get(name);
    if (!h) return false;
    clearTimeout(h);
    clearInterval(h);
    this.handles.delete(name);
    return true;
  }
}
