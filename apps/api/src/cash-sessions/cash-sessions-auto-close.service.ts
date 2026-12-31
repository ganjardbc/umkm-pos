import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { lastOccurrence } from '../common/utils/business-day';
import { CashSessionsService } from './cash-sessions.service';

/**
 * Closes open sessions at the outlet's auto_close_time (HH:mm, WIB).
 * Checked once a minute; an already-closed session throws and is skipped, so
 * overlapping instances are harmless. shortcut: in-process timer, no job queue.
 */
@Injectable()
export class CashSessionsAutoCloseService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(CashSessionsAutoCloseService.name);
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    private prisma: PrismaService,
    private sessions: CashSessionsService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.run(), 60_000);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async run(now = new Date()) {
    const outlets = await this.prisma.outlets.findMany({
      where: { auto_close_time: { not: null }, cash_session_required: true },
      select: { id: true, merchant_id: true, auto_close_time: true },
    });
    for (const outlet of outlets) {
      // Only sessions opened before the last close time; later ones wait.
      const open = await this.prisma.cash_sessions.findMany({
        where: {
          outlet_id: outlet.id,
          closed_at: null,
          opened_at: { lt: lastOccurrence(outlet.auto_close_time!, now) },
        },
        select: { id: true },
      });
      for (const session of open) {
        try {
          await this.sessions.close(session.id, outlet.merchant_id, null, null);
          this.logger.log(`Auto-closed cash session ${session.id}`);
        } catch (error) {
          this.logger.warn(
            `Auto-close skipped for ${session.id}: ${(error as Error).message}`,
          );
        }
      }
    }
  }
}
