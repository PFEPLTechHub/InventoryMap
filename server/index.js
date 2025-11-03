import express from 'express';
import cors from 'cors';
import morgan from 'morgan';

import { testConnection } from './db.js';
import projectsRouter from './routes/projects.js';
import transactionsRouter from './routes/transactions.js';

const app = express();

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
      .map((origin) => origin.replace(/\/$/, ''))
  : undefined;

app.use(cors({
  origin: allowedOrigins || true,
  credentials: true,
}));
app.use(express.json());
app.use(morgan('dev'));

app.get('/api/health', async (req, res) => {
  try {
    await testConnection();
    res.json({ status: 'ok' });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message,
    });
  }
});

app.use('/api/projects', projectsRouter);
app.use('/api/transactions', transactionsRouter);

app.use((err, req, res, _next) => {
  // eslint-disable-next-line no-console
  console.error('API error:', err);
  res.status(err.status || 500).json({
    message: err.message || 'Internal server error',
  });
});

const port = Number(process.env.PORT || 5000);

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`API server listening on port ${port}`);
});

process.on('unhandledRejection', (reason) => {
  // eslint-disable-next-line no-console
  console.error('Unhandled promise rejection:', reason);
});

process.on('SIGTERM', () => {
  process.exit(0);
});

process.on('SIGINT', () => {
  process.exit(0);
});

