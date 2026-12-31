import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database';
import { AuthModule } from './auth/auth.module';
import { MerchantsModule } from './merchants/merchants.module';
import { OutletsModule } from './outlets/outlets.module';
import { ProductsModule } from './products/products.module';
import { TransactionsModule } from './transactions/transactions.module';
import { TransactionItemsModule } from './transaction_items/transaction-items.module';
import { ShiftsModule } from './shifts/shifts.module';
import { WalletsModule } from './wallets/wallets.module';
import { CashSessionsModule } from './cash-sessions/cash-sessions.module';
import { AuditLogsModule } from './audit-logs/audit-logs.module';
import { MetricsModule } from './metrics/metrics.module';
import { StockModule } from './stock/stock.module';
import { CustomersModule } from './customers/customers.module';
import { UsersModule } from './users/users.module';
import { RbacModule } from './rbac/rbac.module';
import { ReportsModule } from './reports/reports.module';
import { SettingsModule } from './settings/settings.module';
import { UploadsModule } from './uploads/uploads.module';
import { NotificationsModule } from './notifications/notifications.module';
import { StoreTablesModule } from './store-tables/store-tables.module';
import { CustomerCatalogModule } from './customer-catalog/customer-catalog.module';
import { AdminModule } from './admin/admin.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    DatabaseModule,
    AuthModule,
    MerchantsModule,
    OutletsModule,
    ProductsModule,
    TransactionsModule,
    TransactionItemsModule,
    ShiftsModule,
    WalletsModule,
    CashSessionsModule,
    AuditLogsModule,
    MetricsModule,
    StockModule,
    CustomersModule,
    UsersModule,
    RbacModule,
    ReportsModule,
    SettingsModule,
    UploadsModule,
    NotificationsModule,
    StoreTablesModule,
    CustomerCatalogModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Apply JwtAuthGuard globally to all routes
    // Can be bypassed with @Public() decorator
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {}
