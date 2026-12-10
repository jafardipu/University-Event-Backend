import { randomInt } from 'crypto';

// Cryptographically secure 6-digit code
export const generateOtp = () => {
  return randomInt(100000, 1000000).toString();
};

export const MAX_OTP_ATTEMPTS = 5;
