import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard, RolesGuard } from './common/guards';
import { buildDbOptions } from './database/db.config';
import { TasksModule } from './tasks/tasks.module';
import { UsersModule } from './users/users.module';

const REQUIRED_ENV = ['DB_USER', 'DB_NAME', 'JWT_SECRET'];

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (env) => {
        const missing = REQUIRED_ENV.filter((k) => !env[k]);
        if (missing.length) {
          throw new Error(`Missing environment variables: ${missing.join(', ')} (see .env.example)`);
        }
        return env;
      },
    }),
    TypeOrmModule.forRoot(buildDbOptions(process.env)),
    // default limit for every route; /auth/login and /auth/register are stricter
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    AuthModule,
    UsersModule,
    TasksModule,
  ],
  providers: [
    // order matters: rate limit -> JWT -> role check
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
