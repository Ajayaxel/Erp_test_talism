import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { corsOptions } from './config/index.js';
import { errorHandler, notFoundHandler, UPLOADS_ROOT } from './middlewares/index.js';
import apiRoutes from './routes/index.js';
import { logger } from './utils/index.js';

export const createApp = () => {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors(corsOptions));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(morgan('combined', { stream: logger.httpStream }));
  app.use('/uploads', express.static(UPLOADS_ROOT));

  app.get('/', (_req, res) => {
    res.json({
      success: true,
      message: 'ERP Admin API is running',
      docs: '/api/health',
    });
  });

  app.use('/api', apiRoutes);
  app.use('/api/v1', apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
