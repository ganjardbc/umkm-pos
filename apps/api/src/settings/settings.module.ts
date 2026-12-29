import { Module } from '@nestjs/common';
import { SettingsService } from './settings.service';
import { SettingsController } from './settings.controller';
import { DatabaseModule } from '../database';
import { UploadsModule } from '../uploads/uploads.module';
import { MailService } from '../mail/mail.service';

@Module({
  imports: [DatabaseModule, UploadsModule],
  controllers: [SettingsController],
  providers: [SettingsService, MailService],
  exports: [SettingsService],
})
export class SettingsModule {}
