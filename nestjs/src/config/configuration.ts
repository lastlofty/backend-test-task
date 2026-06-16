export interface AppConfig {
  port: number;
  databaseUrl: string;
  jwt: {
    secret: string;
    expiresIn: string;
  };
  webhook: {
    url: string | null;
    retries: number;
    retryDelayMs: number;
  };
  analytics: {
    cacheTtl: number;
  };
  redisUrl: string;
}

export default (): AppConfig => ({
  port: parseInt(process.env.PORT ?? '3000', 10),
  databaseUrl: process.env.DATABASE_URL ?? '',
  jwt: {
    secret: process.env.JWT_SECRET ?? 'change-me-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN ?? '1h',
  },
  webhook: {
    url: process.env.WEBHOOK_URL ?? null,
    retries: parseInt(process.env.WEBHOOK_RETRIES ?? '3', 10),
    retryDelayMs: parseInt(process.env.WEBHOOK_RETRY_DELAY_MS ?? '1000', 10),
  },
  analytics: {
    cacheTtl: parseInt(process.env.ANALYTICS_CACHE_TTL ?? '300', 10),
  },
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
});
