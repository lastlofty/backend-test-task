import { BadRequestException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import {
  assertTransitionAllowed,
  stockEffect,
} from '../src/orders/domain/order-status';

describe('assertTransitionAllowed', () => {
  it('allows the forward path', () => {
    expect(() =>
      assertTransitionAllowed(OrderStatus.pending, OrderStatus.confirmed),
    ).not.toThrow();
    expect(() =>
      assertTransitionAllowed(OrderStatus.confirmed, OrderStatus.shipped),
    ).not.toThrow();
    expect(() =>
      assertTransitionAllowed(OrderStatus.shipped, OrderStatus.done),
    ).not.toThrow();
  });

  it('allows cancellation from pending and confirmed only', () => {
    expect(() =>
      assertTransitionAllowed(OrderStatus.pending, OrderStatus.cancelled),
    ).not.toThrow();
    expect(() =>
      assertTransitionAllowed(OrderStatus.confirmed, OrderStatus.cancelled),
    ).not.toThrow();
    expect(() =>
      assertTransitionAllowed(OrderStatus.shipped, OrderStatus.cancelled),
    ).toThrow(BadRequestException);
  });

  it('rejects skipping a step', () => {
    expect(() =>
      assertTransitionAllowed(OrderStatus.pending, OrderStatus.shipped),
    ).toThrow(BadRequestException);
  });

  it('rejects leaving a terminal status', () => {
    expect(() =>
      assertTransitionAllowed(OrderStatus.done, OrderStatus.shipped),
    ).toThrow(BadRequestException);
    expect(() =>
      assertTransitionAllowed(OrderStatus.cancelled, OrderStatus.pending),
    ).toThrow(BadRequestException);
  });
});

describe('stockEffect', () => {
  it('writes off the reservation on confirm', () => {
    expect(stockEffect(OrderStatus.pending, OrderStatus.confirmed)).toEqual({
      stock: -1,
      reserved: -1,
    });
  });

  it('releases the reservation when cancelled while pending', () => {
    expect(stockEffect(OrderStatus.pending, OrderStatus.cancelled)).toEqual({
      stock: 0,
      reserved: -1,
    });
  });

  it('returns written-off units when cancelled while confirmed', () => {
    expect(stockEffect(OrderStatus.confirmed, OrderStatus.cancelled)).toEqual({
      stock: 1,
      reserved: 0,
    });
  });

  it('does not move stock on shipping or completion', () => {
    expect(stockEffect(OrderStatus.confirmed, OrderStatus.shipped)).toEqual({
      stock: 0,
      reserved: 0,
    });
    expect(stockEffect(OrderStatus.shipped, OrderStatus.done)).toEqual({
      stock: 0,
      reserved: 0,
    });
  });
});
