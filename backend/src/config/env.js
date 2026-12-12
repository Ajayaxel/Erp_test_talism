import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const requiredVars = ['MONGO_URI', 'JWT_SECRET'];
const missingVars = requiredVars.filter((key) => !process.env[key]);

if (missingVars.length > 0) {
  throw new Error(`Missing required environment variables: ${missingVars.join(', ')}`);
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5050,
  mongoUri: process.env.MONGO_URI,
  dbName: process.env.DB_NAME || 'erp_admin',
  redisUrl: process.env.REDIS_URL || '',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  attendance: {
    workStartTime: process.env.WORK_START_TIME || '09:30',
    lateGraceMinutes: Number(process.env.LATE_GRACE_MINUTES ?? 15),
    halfDayMinMinutes: Number(process.env.HALF_DAY_MIN_MINUTES ?? 240),
  },
  bootstrapAdmin: {
    name: process.env.BOOTSTRAP_ADMIN_NAME || 'Super Admin',
    email: process.env.BOOTSTRAP_ADMIN_EMAIL || '',
    password: process.env.BOOTSTRAP_ADMIN_PASSWORD || '',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'OpsCore ERP <noreply@opscore.local>',
  },
  jobs: {
    concurrency: Number(process.env.BULLMQ_CONCURRENCY || 5),
    deadlineReminderCron: process.env.DEADLINE_REMINDER_CRON || '*/15 * * * *',
    scheduledTasksCron: process.env.SCHEDULED_TASKS_CRON || '0 * * * *',
  },
  livekit: {
    apiKey: process.env.LIVEKIT_API_KEY || '',
    apiSecret: process.env.LIVEKIT_API_SECRET || '',
    url: process.env.LIVEKIT_URL || '',
    tokenTtl: process.env.LIVEKIT_TOKEN_TTL || '2h',
  },
};
