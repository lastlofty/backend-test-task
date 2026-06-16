import { BadRequestException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';

/**
 * Allowed status transitions.
 *
 *   pending ──▶ confirmed ──▶ shipped ──▶ done
 *      │            │
 *      └────────────┴──▶ cancelled
 *
 * An order can only be cancelled while a reservation is still active, i.e.
 * from `pending` (units are reserved) or `confirmed` (units were written off
 * but have not left the warehouse yet). Once it is `shipped` the goods are gone
 * and the order can no longer be cancelled.
 */
export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.pending]: [OrderStatus.confirmed, OrderStatus.cancelled],
  [OrderStatus.confirmed]: [OrderStatus.shipped, OrderStatus.cancelled],
  [OrderStatus.shipped]: [OrderStatus.done],
  [OrderStatus.done]: [],
  [OrderStatus.cancelled]: [],
};

export function assertTransitionAllowed(
  from: OrderStatus,
  to: OrderStatus,
): void {
  if (!ALLOWED_TRANSITIONS[from].includes(to)) {
    throw new BadRequestException(
      `Cannot change order status from "${from}" to "${to}"`,
    );
  }
}

/**
 * How a single product line affects warehouse counters for a given transition.
 *
 * `stock`    – delta applied to physical stock.
 * `reserved` – delta applied to the reserved counter.
 *
 * For a line of N units:
 *   pending  -> confirmed : reservation is written off (stock -N, reserved -N)
 *   pending  -> cancelled : reservation released        (reserved -N)
 *   confirmed-> cancelled : written-off units returned  (stock +N)
 *   everything else       : no stock movement
 */
export function stockEffect(
  from: OrderStatus,
  to: OrderStatus,
): { stock: number; reserved: number } {
  if (from === OrderStatus.pending && to === OrderStatus.confirmed) {
    return { stock: -1, reserved: -1 };
  }
  if (from === OrderStatus.pending && to === OrderStatus.cancelled) {
    return { stock: 0, reserved: -1 };
  }
  if (from === OrderStatus.confirmed && to === OrderStatus.cancelled) {
    return { stock: 1, reserved: 0 };
  }
  return { stock: 0, reserved: 0 };
}
