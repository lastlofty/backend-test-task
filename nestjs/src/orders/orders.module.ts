import { Module } from '@nestjs/common';
import { WebhookModule } from '../webhook/webhook.module';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [WebhookModule],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
