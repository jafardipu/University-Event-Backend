import catchAsync from '../../utils/catchAsync';
import { Request, Response } from 'express';
import { authServices } from './auth.service';
import sendResponse from '../../utils/sendResponse';
import httpStatus from 'http-status';
import { otpServices } from '../otp/otp.service';
import config from '../../config';

// login
const login = catchAsync(async (req: Request, res: Response) => {
  const result = await authServices.login(req.body, req);
  const sendOtp = await otpServices.resendOtp(result?.email);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'OTP sent your email successfully. Please verify your email',
    data: sendOtp,
  });
});

// ---------------------------------------- login admin -----------------------------------------------
const loginAdmin = catchAsync(async (req: Request, res: Response) => {
  const result = await authServices.loginAdmin(req.body, req);
  const { refreshToken } = result;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cookieOptions: any = {
    secure: config.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 31536000000,
  };

  if (config.NODE_ENV === 'production') {
    cookieOptions.sameSite = 'none';
  }
  res.cookie('refreshToken', refreshToken, cookieOptions);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Logged in successfully',
    data: result,
  });
});

// ---------------------------------------- login staff -----------------------------------------------
const loginStaff = catchAsync(async (req: Request, res: Response) => {
  const result = await authServices.loginStaff(req.body, req);
  const { refreshToken } = result;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cookieOptions: any = {
    secure: config.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 31536000000,
  };

  if (config.NODE_ENV === 'production') {
    cookieOptions.sameSite = 'none';
  }
  res.cookie('refreshToken', refreshToken, cookieOptions);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Logged in successfully',
    data: result,
  });
});

const changePassword = catchAsync(async (req: Request, res: Response) => {
  const result = await authServices.changePassword(req?.user?.userId, req.body);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Password changed successfully',
    data: result,
  });
});

// forgot password
const forgotPassword = catchAsync(async (req: Request, res: Response) => {
  const result = await authServices.forgotPassword(req?.body?.email);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'An OTP sent to your email!',
    data: result,
  });
});

// reset password
const resetPassword = catchAsync(async (req: Request, res: Response) => {
  const result = await authServices.resetPassword(
    req?.headers?.token as string,
    req?.body,
  );
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Password reset successfully',
    data: result,
  });
});

// refresh token
const refreshToken = catchAsync(async (req: Request, res: Response) => {
  // Web dashboard sends the httpOnly cookie; mobile apps send it in the body or a header
  const refreshToken =
    req.cookies?.refreshToken ||
    req.body?.refreshToken ||
    (req.headers['refresh-token'] as string | undefined);
  const result = await authServices.refreshToken(refreshToken);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Access token retrieved successfully',
    data: result,
  });
});

export const authControllers = {
  login,
  loginAdmin,
  loginStaff,
  refreshToken,
  forgotPassword,
  resetPassword,
  changePassword,
};
