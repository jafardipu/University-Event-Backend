import { Request } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

const message = {
  success: false,
  message: 'Too many requests. Please try again later.',
};

const clientIp = (req: Request) => ipKeyGenerator(req.ip ?? '');

// Whole API: flood protection only. Many attendees can share one public IP
// (campus Wi-Fi), so this limit is deliberately high.
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 2000,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIp,
  message,
});

// Login, OTP, register, password reset: counted per IP *and* account
// (email, or the OTP session token), so students on the same network
// don't block each other while one account can't be brute-forced.
// Guessing an OTP is additionally capped per code (MAX_OTP_ATTEMPTS).
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => {
    const account =
      (typeof req.body?.email === 'string' && req.body.email.toLowerCase()) ||
      (typeof req.headers.token === 'string' && req.headers.token.slice(-32)) ||
      '';
    return `${clientIp(req)}|${account}`;
  },
  message,
});
