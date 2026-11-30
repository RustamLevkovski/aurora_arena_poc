import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ApiController } from './api/api.controller';
import { PressureRoomController } from './pressure-room/pressure-room.controller';
import { PressureRoomService } from './pressure-room/pressure-room.service';
import { TelemetryService } from './telemetry/telemetry.service';
import { TelemetryInterceptor } from './telemetry/telemetry.interceptor';

@Module({
  controllers: [ApiController, PressureRoomController],
  providers: [
    PressureRoomService,
    TelemetryService,
    {
      provide: APP_INTERCEPTOR,
      useClass: TelemetryInterceptor,
    },
  ],
})
export class AppModule {}
