import { env } from './env.js';

export const corsOptions = Object.freeze({
  origin: env.corsOrigin,
  credentials: true,
});
