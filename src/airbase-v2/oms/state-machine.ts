import type { OrderLifecycleState } from "../domain/types.ts";

/**
 * Valid OMS state transitions.
 * CRITICAL INVARIANT: UNKNOWN MUST enter RECONCILING before any terminal or retry state.
 * Blind resubmission after timeout/network error is prohibited.
 */
const ALLOWED_TRANSITIONS: Record<OrderLifecycleState, readonly OrderLifecycleState[]> = {
  CREATED: ["VALIDATING"],
  VALIDATING: ["REJECTED", "SUBMITTING"],
  REJECTED: [],
  SUBMITTING: ["ACKNOWLEDGED", "UNKNOWN", "REJECTED", "FILLED"],
  UNKNOWN: ["RECONCILING"],
  RECONCILING: ["ACKNOWLEDGED", "FILLED", "PARTIALLY_FILLED", "REJECTED", "CANCELLED"],
  ACKNOWLEDGED: ["PARTIALLY_FILLED", "FILLED", "CANCEL_PENDING", "CANCELLED"],
  PARTIALLY_FILLED: ["FILLED", "CANCEL_PENDING"],
  CANCEL_PENDING: ["CANCELLED", "FILLED"],
  FILLED: [],
  CANCELLED: [],
};

export function canTransitionOrderState(
  from: OrderLifecycleState,
  to: OrderLifecycleState,
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function assertOrderTransition(
  from: OrderLifecycleState,
  to: OrderLifecycleState,
): void {
  if (!canTransitionOrderState(from, to)) {
    throw new Error(`INVALID_OMS_TRANSITION: Cannot move order from ${from} to ${to}.`);
  }
}

export function isTerminalOrderState(state: OrderLifecycleState): boolean {
  return state === "FILLED" || state === "CANCELLED" || state === "REJECTED";
}

export function requiresReconciliation(state: OrderLifecycleState): boolean {
  return state === "UNKNOWN" || state === "RECONCILING";
}
