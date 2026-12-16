import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppService } from './app.service';
import { Public } from './common/decorators/public.decorator';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly config: ConfigService,
  ) {}

  /** Oldest mobile app version still allowed to talk to this API. */
  @Public()
  @Get('app/mobile-config')
  getMobileConfig() {
    return {
      min_version: this.config.get<string>('MOBILE_MIN_VERSION') || '1.0.0',
    };
  }

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}
