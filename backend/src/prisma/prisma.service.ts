import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import pg from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { initEnvironment } from '../config/env.config.js';

function shouldUseSsl(connectionString?: string): boolean {
  if (process.env.DATABASE_SSL === 'false') {
    return false;
  }
  if (process.env.DATABASE_SSL === 'true') {
    return true;
  }
  if (!connectionString) {
    return false;
  }
  if (connectionString.includes('sslmode=disable')) {
    return false;
  }
  if (/sslmode=(require|prefer|no-verify|verify-ca|verify-full)/i.test(connectionString)) {
    return true;
  }
  return !/localhost|127\.0\.0\.1|::1/i.test(connectionString);
}

function normalizePgConnectionString(connectionString?: string): string | undefined {
  if (!connectionString) return connectionString;
  if (
    /sslmode=(require|prefer)/i.test(connectionString) &&
    !/uselibpqcompat=/i.test(connectionString)
  ) {
    const sep = connectionString.includes('?') ? '&' : '?';
    return `${connectionString}${sep}uselibpqcompat=true`;
  }
  return connectionString;
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private pool: pg.Pool;

  constructor() {
    initEnvironment();
    const connectionString = normalizePgConnectionString(process.env.DATABASE_URL);
    const pool = new pg.Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ...(shouldUseSsl(connectionString) ? { ssl: { rejectUnauthorized: false } } : {}),
    });
    pool.on('error', (err) => {
      console.error('[PrismaService] Unexpected PostgreSQL pool error:', err.message);
    });
    const adapter = new PrismaPg(pool);
    super({ adapter });
    this.pool = pool;
  }

  async onModuleInit() {
    if (process.env.DATABASE_URL) {
      await this.$connect();
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    await this.pool.end();
  }
}
