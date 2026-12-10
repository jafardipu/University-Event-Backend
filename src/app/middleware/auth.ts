import httpStatus from 'http-status';
import jwt from 'jsonwebtoken';
import { JwtPayload } from 'jsonwebtoken';
import catchAsync from '../utils/catchAsync';
import AppError from '../error/AppError';
import config from '../config/index';
import { User } from '../modules/user/user.models';

const auth = (...userRoles: string[]) => {
  return catchAsync(async (req, res, next) => {
    const [scheme, token] = req?.headers?.authorization?.split(' ') ?? [];

    if (!token || scheme?.toLowerCase() !== 'bearer') {
      throw new AppError(httpStatus.UNAUTHORIZED, 'you are not authorized!');
    }
    let decode;
    try {
      decode = jwt.verify(
        token,
        config.jwt_access_secret as string,
      ) as JwtPayload;
    } catch (err) {
      throw new AppError(httpStatus.UNAUTHORIZED, 'unauthorized');
    }
    const { role, userId } = decode;
    if (!role || !userId) {
      throw new AppError(httpStatus.UNAUTHORIZED, 'unauthorized');
    }

    const user = await User.findById(userId).select('role isDeleted');
    if (!user || user.isDeleted) {
      throw new AppError(httpStatus.UNAUTHORIZED, 'user not found');
    }
    // Use the role stored in the database, so a role change takes effect immediately
    if (userRoles.length && !userRoles.includes(user.role)) {
      throw new AppError(httpStatus.FORBIDDEN, 'You are not authorized');
    }

    req.user = { ...decode, role: user.role };
    next();
  });
};
export default auth;
