import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  buildReservationPlan,
  ProductStock,
} from '../src/orders/domain/reservation';

const product = (over: Partial<ProductStock> = {}): ProductStock => ({
  id: 'p1',
  price: new Prisma.Decimal('10.00'),
  stock: 10,
  reserved: 0,
  ...over,
});

describe('buildReservationPlan', () => {
  it('builds lines and total from available stock', () => {
    const products = [
      product({ id: 'p1', price: new Prisma.Decimal('10.00') }),
      product({ id: 'p2', price: new Prisma.Decimal('2.50') }),
    ];

    const plan = buildReservationPlan(products, [
      { productId: 'p1', quantity: 2 },
      { productId: 'p2', quantity: 4 },
    ]);

    expect(plan.lines).toHaveLength(2);
    expect(plan.total.toFixed(2)).toBe('30.00');
  });

  it('uses available stock (stock minus reserved) for the limit', () => {
    const products = [product({ stock: 10, reserved: 8 })];

    expect(() =>
      buildReservationPlan(products, [{ productId: 'p1', quantity: 3 }]),
    ).toThrow(ConflictException);

    // exactly the available amount is allowed
    expect(() =>
      buildReservationPlan(products, [{ productId: 'p1', quantity: 2 }]),
    ).not.toThrow();
  });

  it('merges duplicate product ids before checking availability', () => {
    const products = [product({ stock: 5, reserved: 0 })];

    expect(() =>
      buildReservationPlan(products, [
        { productId: 'p1', quantity: 3 },
        { productId: 'p1', quantity: 3 },
      ]),
    ).toThrow(ConflictException);
  });

  it('rejects an unknown product', () => {
    expect(() =>
      buildReservationPlan([], [{ productId: 'ghost', quantity: 1 }]),
    ).toThrow(NotFoundException);
  });

  it('rejects a non-positive quantity', () => {
    const products = [product()];

    expect(() =>
      buildReservationPlan(products, [{ productId: 'p1', quantity: 0 }]),
    ).toThrow(BadRequestException);
  });

  it('rejects an empty order', () => {
    expect(() => buildReservationPlan([product()], [])).toThrow(
      BadRequestException,
    );
  });
});
