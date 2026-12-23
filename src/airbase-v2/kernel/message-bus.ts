import { createHash } from "node:crypto";
import type { KernelClock } from "./clock.ts";

/**
 * Typed MessageBus (inspired by NautilusTrader's kernel MessageBus).
 * Supports:
 *  - Deterministic FIFO Publish/Subscribe with wildcard topic matching (`events.order.*`)
 *  - Point-to-Point Command/Endpoint dispatch (`exec.submit_order`)
 *  - Monotonic sequence journaling + SHA-256 deterministic replay fingerprinting
 */

export type EventCategory =
  | "DATA"
  | "SIGNAL"
  | "COMMAND"
  | "RISK"
  | "ORDER"
  | "POSITION"
  | "ACCOUNT"
  | "SYSTEM";

export interface JournaledEvent<TPayload = unknown> {
  seq: number;
  tsMs: number;
  isoTime: string;
  topic: string;
  category: EventCategory;
  type: string;
  payload: TPayload;
}

export type MessageHandler<T = unknown> = (event: JournaledEvent<T>) => void;
export type CommandHandler<TReq = unknown, TRes = void> = (command: TReq) => TRes;

function topicMatches(pattern: string, topic: string): boolean {
  if (pattern === topic || pattern === "*") return true;
  if (pattern.endsWith(".*")) {
    const prefix = pattern.slice(0, -1); // keep trailing dot
    return topic.startsWith(prefix);
  }
  return false;
}

function inferCategory(topic: string): EventCategory {
  if (topic.startsWith("data.")) return "DATA";
  if (topic.startsWith("signal.")) return "SIGNAL";
  if (topic.startsWith("cmd.")) return "COMMAND";
  if (topic.startsWith("risk.")) return "RISK";
  if (topic.startsWith("events.order.")) return "ORDER";
  if (topic.startsWith("events.position.")) return "POSITION";
  if (topic.startsWith("events.account.")) return "ACCOUNT";
  return "SYSTEM";
}

export interface MessageBusOptions {
  clock: KernelClock;
  /** Keep journaled events in memory (bounded by maxJournalEntries). */
  recordJournal?: boolean;
  /** Max full event payloads retained for UI inspection (hash still hashes all non-data events). */
  maxJournalEntries?: number;
  /** Whether to include high-frequency DATA bar events in the retained sample tape. */
  journalDataEvents?: boolean;
}

export class MessageBus {
  private readonly clock: KernelClock;
  private readonly recordJournal: boolean;
  private readonly maxJournalEntries: number;
  private readonly journalDataEvents: boolean;

  private subscriptions: Array<{ pattern: string; handler: MessageHandler<unknown> }> = [];
  private endpoints: Map<string, CommandHandler<unknown, unknown>> = new Map();
  private sequence = 0;
  private eventsProcessed = 0;
  private orderEventsCount = 0;
  private journal: JournaledEvent[] = [];
  private hasher = createHash("sha256");

  constructor(options: MessageBusOptions) {
    this.clock = options.clock;
    this.recordJournal = options.recordJournal ?? true;
    this.maxJournalEntries = options.maxJournalEntries ?? 250;
    this.journalDataEvents = options.journalDataEvents ?? false;
  }

  subscribe<T = unknown>(pattern: string, handler: MessageHandler<T>): () => void {
    const wrapped = handler as MessageHandler<unknown>;
    this.subscriptions.push({ pattern, handler: wrapped });
    return () => {
      const idx = this.subscriptions.findIndex((s) => s.pattern === pattern && s.handler === wrapped);
      if (idx >= 0) this.subscriptions.splice(idx, 1);
    };
  }

  registerEndpoint<TReq = unknown, TRes = void>(
    endpoint: string,
    handler: CommandHandler<TReq, TRes>,
  ): void {
    this.endpoints.set(endpoint, handler as CommandHandler<unknown, unknown>);
  }

  send<TReq = unknown, TRes = void>(endpoint: string, command: TReq): TRes {
    const handler = this.endpoints.get(endpoint);
    if (!handler) {
      throw new Error(`MESSAGE_BUS_ENDPOINT_MISSING: No handler registered for '${endpoint}'.`);
    }
    this.recordEvent(`cmd.${endpoint}`, "COMMAND", endpoint, command);
    return handler(command) as TRes;
  }

  publish<T = unknown>(topic: string, type: string, payload: T): JournaledEvent<T> {
    const event = this.recordEvent(topic, inferCategory(topic), type, payload);
    // Snapshot subscriber list to keep dispatch deterministic if a handler subscribes/unsubscribes
    const targets = this.subscriptions.filter((s) => topicMatches(s.pattern, topic));
    for (const sub of targets) {
      sub.handler(event);
    }
    return event;
  }

  private recordEvent<T>(
    topic: string,
    category: EventCategory,
    type: string,
    payload: T,
  ): JournaledEvent<T> {
    this.sequence += 1;
    this.eventsProcessed += 1;
    if (category === "ORDER") this.orderEventsCount += 1;

    const tsMs = this.clock.nowMs();
    const event: JournaledEvent<T> = {
      seq: this.sequence,
      tsMs,
      isoTime: new Date(tsMs).toISOString(),
      topic,
      category,
      type,
      payload,
    };

    // Always fold non-data events into the deterministic SHA-256 simulation fingerprint
    if (category !== "DATA") {
      this.hasher.update(
        `${event.seq}|${event.tsMs}|${event.topic}|${event.type}|${JSON.stringify(payload)}\n`,
      );
    }

    if (this.recordJournal && (this.journalDataEvents || category !== "DATA")) {
      if (this.journal.length < this.maxJournalEntries) {
        this.journal.push(event);
      }
    }

    return event;
  }

  getEventsProcessed(): number {
    return this.eventsProcessed;
  }

  getOrderEventsCount(): number {
    return this.orderEventsCount;
  }

  getJournal(): JournaledEvent[] {
    return this.journal;
  }

  /**
   * Produces a stable 16-hex-char prefix of the SHA-256 digest across every
   * control/order/position/risk event processed in this run.
   */
  getDeterministicHash(): string {
    return this.hasher.copy().digest("hex").slice(0, 16);
  }
}
