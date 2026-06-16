import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

export interface TopProduct {
  productId: string;
  name: string;
  orderCount: number;
  totalQuantity: number;
}

const CACHE_KEY = 'analytics:top-products:30d';
const WINDOW_DAYS = 30;
const TOP_LIMIT = 5;

@Injectable()
export class AnalyticsService {
  private readonly cacheTtl: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    config: ConfigService,
  ) {
    this.cacheTtl = config.get<number>('analytics.cacheTtl', 300);
  }

  /**
   * Top products by number of orders over the last 30 days. Cancelled orders
   * are excluded. The result is cached in Redis to keep the hot dashboard
   * endpoint cheap.
   */
  async topProducts(): Promise<TopProduct[]> {
    const cached = await this.redis.get<TopProduct[]>(CACHE_KEY);
    if (cached) {
      return cached;
    }

    const rows = await this.prisma.$queryRaw<
      Array<{
        productId: string;
        name: string;
        orderCount: bigint;
        totalQuantity: bigint;
      }>
    >`
      SELECT p.id AS "productId",
             p.name AS "name",
             COUNT(DISTINCT o.id) AS "orderCount",
             SUM(oi.quantity) AS "totalQuantity"
      FROM "OrderItem" oi
      JOIN "Order" o ON o.id = oi."orderId"
      JOIN "Product" p ON p.id = oi."productId"
      WHERE o."createdAt" >= NOW() - (${WINDOW_DAYS} || ' days')::interval
        AND o.status <> 'cancelled'
      GROUP BY p.id, p.name
      ORDER BY "orderCount" DESC, "totalQuantity" DESC
      LIMIT ${TOP_LIMIT}
    `;

    const result: TopProduct[] = rows.map((row) => ({
      productId: row.productId,
      name: row.name,
      orderCount: Number(row.orderCount),
      totalQuantity: Number(row.totalQuantity),
    }));

    await this.redis.set(CACHE_KEY, result, this.cacheTtl);
    return result;
  }
}
