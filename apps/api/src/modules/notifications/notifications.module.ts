import { Module } from '@nestjs/common';
import { BookingReminderService } from './booking-reminder.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsListener } from './notifications.listener';
import { NotificationsService } from './notifications.service';
import { PushDispatcherService } from './push-dispatcher.service';

@Module({
  controllers: [NotificationsController],
  providers: [
    PushDispatcherService,
    NotificationsService,
    NotificationsListener,
    BookingReminderService,
  ],
  exports: [NotificationsService, PushDispatcherService],
})
export class NotificationsModule {}
