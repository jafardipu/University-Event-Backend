/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
import httpStatus from 'http-status';
import AppError from '../../error/AppError';
import { IUser } from './user.interface';
import { User } from './user.models';
import QueryBuilder from '../../class/builder/QueryBuilder';
import pick from '../../utils/pick';
import bcrypt from 'bcrypt';
import config from '../../config';
import { USER_ROLE } from './user.constants';

// Fields each kind of update may change. Anything else in the request body
// (role, status, seat, password, verification, ...) is ignored.
const REGISTER_FIELDS = ['name', 'phoneNumber', 'section', 'profile'];
// fcmToken: the app refreshes its push token, or clears it (null) on logout
const SELF_UPDATE_FIELDS = [
  'name',
  'phoneNumber',
  'section',
  'profile',
  'fcmToken',
];
const ADMIN_UPDATE_FIELDS = [
  'name',
  'email',
  'phoneNumber',
  'section',
  'seat',
  'profile',
  'role',
  'status',
  'password',
];
// Roles an admin may assign through the update endpoint
const ASSIGNABLE_ROLES = [
  USER_ROLE.user,
  USER_ROLE.student,
  USER_ROLE.faculty,
  USER_ROLE.staff,
];
const ATTENDEE_ROLES = [USER_ROLE.user, USER_ROLE.student, USER_ROLE.faculty];

export type IFilter = {
  searchTerm?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
};
const createUser = async (payload: IUser): Promise<IUser> => {
  const isExist = await User.isUserExist(payload.email as string);
  const isSeatBooked = await User.isUserSeatBooked(payload.seat as string);

  if (isExist) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      'User already exists with this email',
    );
  }

  if (isSeatBooked) {
    throw new AppError(httpStatus.FORBIDDEN, 'This seat is already booked');
  }

  const user = await User.create(payload);
  if (!user) {
    throw new AppError(httpStatus.BAD_REQUEST, 'User creation failed');
  }
  return user;
};

// create staff role
const createStaff = async (payload: IUser): Promise<IUser> => {
  payload = {
    ...(pick(payload as any, [
      'name',
      'email',
      'password',
      'phoneNumber',
      'profile',
    ]) as IUser),
    verification: { otp: 0, status: true } as IUser['verification'],
  };
  const isExist = await User.isUserExist(payload.email as string);

  if (isExist) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      'User already exists with this email',
    );
  }
  payload.role = 'staff';

  const user = await User.create(payload);
  if (!user) {
    throw new AppError(httpStatus.BAD_REQUEST, 'Staff creation failed');
  }
  return user;
};

// ----------------------------------- user registration for first time entry ---------------------
const registerUser = async (email: string, payload: Partial<IUser>) => {
  const isExist = await User.isUserExist(payload.email as string);

  if (!isExist) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      'This email is not listed yet. Please contact with admin',
    );
  }

  if (isExist?.isDeleted) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      'This email user removed from list. Please contact with admin',
    );
  }

  if (isExist.role === 'admin') {
    throw new AppError(
      httpStatus.FORBIDDEN,
      'This email is registered as admin. Please use for admin login',
    );
  } else if (isExist.role === 'staff') {
    throw new AppError(
      httpStatus.FORBIDDEN,
      'This email is registered as staff. Please use for staff login',
    );
  }

  if (isExist.fistTimeRegistered) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      'This email is already registered. Please sign in with this email',
    );
  }

  const updatedData = {
    ...pick(payload as any, REGISTER_FIELDS),
    fistTimeRegistered: true,
    registeredAt: new Date(),
  };
  const user = await User.findOneAndUpdate({ email }, updatedData, {
    new: true,
  });
  if (!user) {
    throw new AppError(httpStatus.BAD_REQUEST, 'User registration failed');
  }
  return user;
};
// -----------------------------------------------------------------------------------------------

const getAllUser = async (query: Record<string, any>) => {
  const userModel = new QueryBuilder(
    User.find({ role: { $nin: ['admin', 'staff'] } }).select('-password'),
    query,
  )
    .search(['name', 'email', 'phoneNumber', 'seat', 'section', 'role'])
    .filter()
    .paginate()
    .sort()
    .fields();
  const data: any = await userModel.modelQuery;
  const meta = await userModel.countTotal();
  return {
    data,
    meta,
  };
};
const getAllStaff = async (query: Record<string, any>) => {
  // query.role = 'staff';
  const userModel = new QueryBuilder(
    User.find({ role: 'staff' }).select('-password'),
    query,
  )
    .search(['name', 'email', 'phoneNumber', 'seat', 'section', 'role'])
    .filter()
    .paginate()
    .sort()
    .fields();
  const data: any = await userModel.modelQuery;
  const meta = await userModel.countTotal();
  return {
    data,
    meta,
  };
};

const getUserById = async (id: string) => {
  const result = await User.findById(id).select('-password');
  if (!result) {
    throw new AppError(httpStatus.NOT_FOUND, 'User not found');
  }
  return result;
};

const getAttendanceStats = async () => {
  const result = await User.aggregate([
    { $match: { role: { $nin: ['admin', 'staff'] } } },
    {
      $group: {
        _id: null,
        totalUsers: { $sum: 1 },
        checkedIn: {
          $sum: {
            $cond: [{ $eq: ['$status', 'attended'] }, 1, 0],
          },
        },
        notArrived: {
          $sum: {
            $cond: [{ $eq: ['$status', 'absent'] }, 1, 0],
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        totalUsers: 1,
        checkedIn: 1,
        notArrived: 1,
        attendanceRate: {
          $round: [
            {
              $multiply: [{ $divide: ['$checkedIn', '$totalUsers'] }, 100],
            },
            2,
          ],
        },
      },
    },
  ]);

  return (
    result[0] ?? {
      totalUsers: 0,
      checkedIn: 0,
      notArrived: 0,
      attendanceRate: 0,
    }
  );
};

const qrCodeScan = async (email: string) => {
  const user = await User.isUserExist(email);

  if (!user || user.isDeleted) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      'No attendee found for this QR code',
    );
  }
  if (!ATTENDEE_ROLES.includes(user.role)) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      'This QR code is not an attendee pass',
    );
  }
  if (user?.status === 'attended') {
    throw new AppError(httpStatus.BAD_REQUEST, 'User already checked in');
  }

  const updatedData = { status: 'attended', checkInTime: new Date() };
  const result = await User.findOneAndUpdate({ email }, updatedData, {
    new: true,
  });
  return result;
};

// Admin editing any user from the dashboard
const updateUser = async (id: string, payload: Partial<IUser>) => {
  const data: Partial<IUser> = pick(payload as any, ADMIN_UPDATE_FIELDS);
  if (data.role && !ASSIGNABLE_ROLES.includes(data.role)) {
    throw new AppError(httpStatus.BAD_REQUEST, 'This role can not be assigned');
  }
  if (data.password) {
    // findByIdAndUpdate skips the save hook, so hash here
    data.password = await bcrypt.hash(
      data.password,
      Number(config.bcrypt_salt_rounds),
    );
  } else {
    delete data.password;
  }
  const user = await User.findByIdAndUpdate(id, data, { new: true });
  if (!user) {
    throw new AppError(httpStatus.BAD_REQUEST, 'User updating failed');
  }

  return user;
};

// A signed-in user editing their own profile
const updateMyProfile = async (id: string, payload: Partial<IUser>) => {
  const data = pick(payload as any, SELF_UPDATE_FIELDS);
  const user = await User.findByIdAndUpdate(id, data, { new: true });
  if (!user) {
    throw new AppError(httpStatus.BAD_REQUEST, 'User updating failed');
  }

  return user;
};

const deleteUser = async (id: string) => {
  const user = await User.findByIdAndUpdate(
    id,
    { isDeleted: true },
    { new: true },
  );

  if (!user) {
    throw new AppError(httpStatus.BAD_REQUEST, 'user deleting failed');
  }

  return user;
};

export const userService = {
  createUser,
  createStaff,
  getAllUser,
  getAllStaff,
  getUserById,
  updateUser,
  updateMyProfile,
  deleteUser,
  registerUser,
  qrCodeScan,
  getAttendanceStats,
};
