import { ConflictException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { OrdersService } from '../src/orders/orders.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { WebhookService } from '../src/webhook/webhook.service';

type Tx = {
  product: { findMany: jest.Mock; update: jest.Mock };
  order: { create: jest.Mock; update: jest.Mock };
  $executeRaw: jest.Mock;
};

describe('OrdersService', () => {
  let service: OrdersService;
  let prisma: {
    $transaction: jest.Mock;
    order: { findUnique: jest.Mock };
  };
  let tx: Tx;
  let webhook: { dispatchStatusChange: jest.Mock };

  beforeEach(() => {
    tx = {
      product: { findMany: jest.fn(), update: jest.fn() },
      order: { create: jest.fn(), update: jest.fn() },
      $executeRaw: jest.fn().mockResolvedValue(1),
    };

    prisma = {
      $transaction: jest.fn((cb) => cb(tx)),
      order: { findUnique: jest.fn() },
    };

    webhook = { dispatchStatusChange: jest.fn() };

    service = new OrdersService(
      prisma as unknown as PrismaService,
      webhook as unknown as WebhookService,
    );
  });

  describe('create', () => {
    it('reserves stock and persists the order with the computed total', async () => {
      tx.product.findMany.mockResolvedValue([
        { id: 'p1', price: new Prisma.Decimal('10.00'), stock: 5, reserved: 0 },
        { id: 'p2', price: new Prisma.Decimal('2.00'), stock: 5, reserved: 0 },
      ]);
      tx.order.create.mockResolvedValue({ id: 'o1' });

      await service.create({
        items: [
          { productId: 'p1', quantity: 2 },
          { productId: 'p2', quantity: 1 },
        ],
      });

      expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
      const total = tx.order.create.mock.calls[0][0].data
        .total as Prisma.Decimal;
      expect(total.toFixed(2)).toBe('22.00');
    });

    it('throws when a concurrent order already took the stock', async () => {
      tx.product.findMany.mockResolvedValue([
        { id: 'p1', price: new Prisma.Decimal('10.00'), stock: 5, reserved: 0 },
      ]);
      // The conditional UPDATE matched no rows: someone reserved it first.
      tx.$executeRaw.mockResolvedValue(0);

      await expect(
        service.create({ items: [{ productId: 'p1', quantity: 2 }] }),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(tx.order.create).not.toHaveBeenCalled();
    });
  });

  describe('changeStatus', () => {
    const baseOrder = {
      id: 'o1',
      status: OrderStatus.pending,
      items: [
        { productId: 'p1', quantity: 2 },
        { productId: 'p2', quantity: 1 },
      ],
    };

    it('writes off reserved stock on confirm and fires the webhook', async () => {
      prisma.order.findUnique.mockResolvedValue(baseOrder);
      tx.order.update.mockResolvedValue({
        ...baseOrder,
        status: OrderStatus.confirmed,
      });

      await service.changeStatus('o1', OrderStatus.confirmed);

      expect(tx.product.update).toHaveBeenCalledWith({
        where: { id: 'p1' },
        data: { stock: { increment: -2 }, reserved: { increment: -2 } },
      });
      expect(webhook.dispatchStatusChange).toHaveBeenCalledWith(
        'o1',
        OrderStatus.pending,
        OrderStatus.confirmed,
      );
    });

    it('releases the reservation on cancel from pending', async () => {
      prisma.order.findUnique.mockResolvedValue(baseOrder);
      tx.order.update.mockResolvedValue({
        ...baseOrder,
        status: OrderStatus.cancelled,
      });

      await service.changeStatus('o1', OrderStatus.cancelled);

      expect(tx.product.update).toHaveBeenCalledWith({
        where: { id: 'p1' },
        data: { stock: { increment: 0 }, reserved: { increment: -2 } },
      });
    });

    it('rejects an illegal transition before touching the database', async () => {
      prisma.order.findUnique.mockResolvedValue({
        ...baseOrder,
        status: OrderStatus.shipped,
      });

      await expect(
        service.changeStatus('o1', OrderStatus.pending),
      ).rejects.toThrow();

      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(webhook.dispatchStatusChange).not.toHaveBeenCalled();
    });
  });
});
