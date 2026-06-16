import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { WebhookService } from '../webhook/webhook.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { assertTransitionAllowed, stockEffect } from './domain/order-status';
import { buildReservationPlan } from './domain/reservation';

const ORDER_INCLUDE = { items: true } satisfies Prisma.OrderInclude;

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly webhook: WebhookService,
  ) {}

  /**
   * Creates an order and reserves stock for it. The whole operation runs in a
   * single transaction: validation builds the plan from a current snapshot, and
   * a conditional UPDATE then reserves each product atomically so two parallel
   * orders cannot oversell the same units.
   */
  async create(dto: CreateOrderDto) {
    const productIds = [...new Set(dto.items.map((i) => i.productId))];

    return this.prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, price: true, stock: true, reserved: true },
      });

      const plan = buildReservationPlan(products, dto.items);

      for (const line of plan.lines) {
        const updated = await tx.$executeRaw`
          UPDATE "Product"
          SET reserved = reserved + ${line.quantity}, "updatedAt" = NOW()
          WHERE id = ${line.productId}
            AND stock - reserved >= ${line.quantity}
        `;
        if (updated === 0) {
          throw new ConflictException(
            `Not enough stock for product ${line.productId}`,
          );
        }
      }

      return tx.order.create({
        data: {
          total: plan.total,
          items: {
            create: plan.lines.map((line) => ({
              productId: line.productId,
              quantity: line.quantity,
              price: line.price,
            })),
          },
        },
        include: ORDER_INCLUDE,
      });
    });
  }

  findAll() {
    return this.prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      include: ORDER_INCLUDE,
    });
  }

  findOne(id: string) {
    return this.getOrThrow(id);
  }

  /**
   * Moves an order to a new status, applying the matching stock movement, and
   * fires the status-change webhook once the change is committed.
   */
  async changeStatus(id: string, next: OrderStatus) {
    const order = await this.getOrThrow(id);
    const current = order.status;
    assertTransitionAllowed(current, next);

    const effect = stockEffect(current, next);

    const updated = await this.prisma.$transaction(async (tx) => {
      if (effect.stock !== 0 || effect.reserved !== 0) {
        for (const item of order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: {
              stock: { increment: effect.stock * item.quantity },
              reserved: { increment: effect.reserved * item.quantity },
            },
          });
        }
      }

      return tx.order.update({
        where: { id },
        data: { status: next },
        include: ORDER_INCLUDE,
      });
    });

    // Webhook delivery must not block or fail the status change.
    this.webhook.dispatchStatusChange(id, current, next);

    return updated;
  }

  private async getOrThrow(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: ORDER_INCLUDE,
    });
    if (!order) {
      throw new NotFoundException(`Order ${id} not found`);
    }
    return order;
  }
}
