import httpStatus from 'http-status';
import AppError from '../../error/AppError';
import jwt, { JwtPayload, Secret } from 'jsonwebtoken';
import { generateOtp, MAX_OTP_ATTEMPTS } from '../../utils/otpGenerator';
import moment from 'moment';
import { sendEmail } from '../../utils/mailSender';
import config from '../../config';
import { User } from '../user/user.models';
import { IUser } from '../user/user.interface';
import fs from 'fs';
import path from 'path';
import { createToken } from '../auth/auth.utils';
import { IJwtPayload } from '../auth/auth.interface';

const verifyOtp = async (
  token: string,
  otp: string | number,
  FCMToken: string | undefined,
) => {
  if (!token) {
    throw new AppError(httpStatus.UNAUTHORIZED, 'You are not authorized');
  }

  let decode;
  try {
    decode = jwt.verify(
      token,
      config.jwt_access_secret as Secret,
    ) as JwtPayload;
  } catch (err) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      'Session has expired. Please try to submit OTP within 3 minute',
    );
  }

  const user: IUser | null = await User.findById(decode?.userId).select(
    'verification status ',
  );
  if (!user) {
    throw new AppError(httpStatus.BAD_REQUEST, 'User not found');
  }
  if (new Date() > user?.verification?.expiresAt) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      'OTP has expired. Please resend it',
    );
  }
  if ((user?.verification?.attempts ?? 0) >= MAX_OTP_ATTEMPTS) {
    throw new AppError(
      httpStatus.TOO_MANY_REQUESTS,
      'Too many wrong attempts. Please request a new OTP',
    );
  }
  if (
    !user?.verification?.otp ||
    Number(otp) !== Number(user?.verification?.otp)
  ) {
    await User.updateOne(
      { _id: user?._id },
      { $inc: { 'verification.attempts': 1 } },
    );
    throw new AppError(httpStatus.BAD_REQUEST, 'OTP did not match');
  }

  const updateData: any = {
    verification: {
      otp: 0,
      expiresAt: moment().add(3, 'minute'),
      status: true,
      attempts: 0,
    },
  };

  if (FCMToken) {
    updateData.fcmToken = FCMToken;
  }

  const updateUser = await User.findByIdAndUpdate(
    user?._id,
    { $set: updateData },
    { new: true },
  ).select('email _id username role');

  const jwtPayload: IJwtPayload = {
    email: updateUser?.email!,
    role: updateUser?.role!,
    userId: updateUser?._id.toString()!,
  };

  const accessToken = createToken(
    jwtPayload,
    config.jwt_access_secret as string,
    config.jwt_access_expires_in as string,
  );

  const refreshToken = createToken(
    jwtPayload,
    config.jwt_refresh_secret as string,
    config.jwt_refresh_expires_in as string,
  );

  // const jwtToken = jwt.sign(jwtPayload, config.jwt_access_secret as Secret, {
  //   expiresIn: '30d',
  // });

  return { user: updateUser, accessToken, refreshToken };
};

const resendOtp = async (email: string) => {
  const user = await User.findOne({ email });

  if (!user || user.isDeleted) {
    throw new AppError(httpStatus.BAD_REQUEST, 'User not found');
  }

  const otp = generateOtp();
  const expiresAt = moment().add(3, 'minute');

  const updateOtp = await User.findByIdAndUpdate(
    user?._id,
    {
      $set: {
        expireAt: null,
        verification: {
          otp,
          expiresAt,
          status: false,
          attempts: 0,
        },
      },
    },
    { new: true },
  );

  if (!updateOtp) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      'Failed to resend OTP. Please try again later',
    );
  }

  const jwtPayload = {
    email: user?.email,
    phoneNumber: user?.phoneNumber,
    userId: user?._id,
  };
  const token = jwt.sign(jwtPayload, config.jwt_access_secret as Secret, {
    expiresIn: '3m',
  });

  const otpEmailPath = path.join(
    __dirname,
    '../../../../public/view/otp_mail.html',
  );

  await sendEmail(
    user?.email,
    'Your One Time OTP',
    fs
      .readFileSync(otpEmailPath, 'utf8')
      .replace('{{otp}}', otp)
      .replace('{{fullName}}', user?.name)
      .replace('{{email}}', user?.email),
  );

  return { otpToken: token };
};

export const otpServices = {
  verifyOtp,
  resendOtp,
};
