import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

export interface RequestedItem {
  productId: string;
  quantity: number;
}

/** Minimal product shape the reservation logic needs to make a decision. */
export interface ProductStock {
  id: string;
  price: Prisma.Decimal;
  stock: number;
  reserved: number;
}

export interface ReservationLine {
  productId: string;
  quantity: number;
  price: Prisma.Decimal;
}

export interface ReservationPlan {
  lines: ReservationLine[];
  total: Prisma.Decimal;
}

/**
 * Validates a set of requested items against current stock and produces the
 * lines to persist together with the order total.
 *
 * Availability is `stock - reserved`: a product may have physical stock that is
 * already promised to other pending orders, and that part must not be sold
 * twice. Repeated product ids in the request are merged into a single line.
 *
 * Throws on the first violation; the caller runs this inside a transaction so
 * nothing is persisted when it throws.
 */
export function buildReservationPlan(
  products: ProductStock[],
  items: RequestedItem[],
): ReservationPlan {
  if (items.length === 0) {
    throw new BadRequestException('Order must contain at least one item');
  }

  const requested = mergeQuantities(items);
  const byId = new Map(products.map((p) => [p.id, p]));

  const lines: ReservationLine[] = [];
  let total = new Prisma.Decimal(0);

  for (const [productId, quantity] of requested) {
    const product = byId.get(productId);
    if (!product) {
      throw new NotFoundException(`Product ${productId} not found`);
    }

    const available = product.stock - product.reserved;
    if (quantity > available) {
      throw new ConflictException(
        `Not enough stock for product ${productId}: requested ${quantity}, available ${available}`,
      );
    }

    lines.push({ productId, quantity, price: product.price });
    total = total.plus(product.price.times(quantity));
  }

  return { lines, total };
}

function mergeQuantities(items: RequestedItem[]): Map<string, number> {
  const merged = new Map<string, number>();
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new BadRequestException(
        `Quantity for product ${item.productId} must be a positive integer`,
      );
    }
    merged.set(
      item.productId,
      (merged.get(item.productId) ?? 0) + item.quantity,
    );
  }
  return merged;
}
