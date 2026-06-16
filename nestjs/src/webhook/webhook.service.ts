import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OrderStatus } from '@prisma/client';
import axios from 'axios';

interface StatusChangePayload {
  orderId: string;
  oldStatus: OrderStatus;
  newStatus: OrderStatus;
  timestamp: string;
}

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);
  private readonly url: string | null;
  private readonly retries: number;
  private readonly retryDelayMs: number;

  constructor(config: ConfigService) {
    this.url = config.get<string>('webhook.url') ?? null;
    this.retries = config.get<number>('webhook.retries', 3);
    this.retryDelayMs = config.get<number>('webhook.retryDelayMs', 1000);
  }

  /**
   * Notifies the configured endpoint about an order status change. Runs in the
   * background and swallows all errors so a failing webhook can never block or
   * roll back the status change itself.
   */
  dispatchStatusChange(
    orderId: string,
    oldStatus: OrderStatus,
    newStatus: OrderStatus,
  ): void {
    if (!this.url) {
      return;
    }

    const payload: StatusChangePayload = {
      orderId,
      oldStatus,
      newStatus,
      timestamp: new Date().toISOString(),
    };

    void this.deliver(this.url, payload);
  }

  private async deliver(url: string, payload: StatusChangePayload) {
    for (let attempt = 1; attempt <= this.retries; attempt++) {
      try {
        await axios.post(url, payload, { timeout: 5000 });
        return;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        this.logger.warn(
          `Webhook attempt ${attempt}/${this.retries} failed for order ${payload.orderId}: ${message}`,
        );
        if (attempt < this.retries) {
          await this.delay(this.retryDelayMs * attempt);
        }
      }
    }
    this.logger.error(
      `Webhook delivery gave up for order ${payload.orderId} after ${this.retries} attempts`,
    );
  }

  private delay(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
