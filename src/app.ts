import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Application, Request, Response } from 'express';
import helmet from 'helmet';
import config from './app/config';
import globalErrorHandler from './app/middleware/globalErrorhandler';
import notFound from './app/middleware/notfound';
import { apiLimiter } from './app/middleware/rateLimiter';
import router from './app/routes';

const app: Application = express();

// Behind a reverse proxy (nginx / load balancer) so req.ip and rate limits use the real client IP
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(express.static('public'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use(cookieParser());

// Only the configured web origins (admin dashboard / web frontend) may call the API from a browser.
// Mobile apps are not affected by CORS. If CORS_ORIGINS is empty, all origins are allowed (development only).
if (!config.cors_origins.length && config.NODE_ENV === 'production') {
  console.warn('⚠️  CORS_ORIGINS is not set: every web origin is allowed.');
}
app.use(
  cors({
    origin: config.cors_origins.length ? config.cors_origins : true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  }),
);

// application routes
app.use('/api/v1', apiLimiter, router);
app.get('/', (req: Request, res: Response) => {
  res.send('server is running');
});
app.use(globalErrorHandler);

//Not Found
app.use(notFound);

export default app;
