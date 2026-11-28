import { Module } from '@nestjs/common';
import { BusinessesModule } from '../businesses/businesses.module';
import { StaffModule } from '../staff/staff.module';
import { AvailabilityService } from './availability.service';
import { SchedulesController } from './schedules.controller';
import { SchedulesService } from './schedules.service';

@Module({
  imports: [BusinessesModule, StaffModule],
  controllers: [SchedulesController],
  providers: [SchedulesService, AvailabilityService],
  exports: [SchedulesService, AvailabilityService],
})
export class SchedulesModule {}
