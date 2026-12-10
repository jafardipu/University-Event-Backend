import { Schema, model } from 'mongoose';
import { IUser, UserModel } from './user.interface';
import { Role, USER_ROLE } from './user.constants';
import bcrypt from 'bcrypt';
import config from '../../config';

const userSchema: Schema<IUser> = new Schema(
  {
    //basic info
    name: {
      type: String,
      required: true,
      default: null,
    },
    password: {
      type: String,
      required: false,
      default: null,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    role: {
      type: String,
      enum: Role,
      default: USER_ROLE.student,
    },
    profile: {
      type: String,
      default: null,
    },
    phoneNumber: {
      type: String,
      // sparse: true,
      trim: true,
      validate: {
        validator: function (v: string) {
          return /^(\+?\d{8,15})$/.test(v);
        },
        message: (props: any) => `${props.value} is not a valid phone number!`,
      },
    },
    status: {
      type: String,
      enum: ['attended', 'absent'],
      default: 'absent',
    },
    section: {
      type: String,
      default: null,
    },
    // unique only among users that actually have a seat (staff/admin have none)
    seat: {
      type: String,
    },
    fistTimeRegistered: {
      type: Boolean,
      default: false,
    },
    registeredAt: {
      type: Date,
      default: null,
    },
    checkInTime: {
      type: Date,
      default: null,
    },
    fcmToken: {
      type: String,
      default: null,
    },
    verification: {
      otp: {
        type: Schema.Types.Mixed,
        default: 0,
      },
      expiresAt: {
        type: Date,
      },
      status: {
        type: Boolean,
        default: false,
      },
      attempts: {
        type: Number,
        default: 0,
      },
    },
    device: {
      ip: {
        type: String,
      },
      browser: {
        type: String,
      },
      os: {
        type: String,
      },
      device: {
        type: String,
      },
      lastLogin: {
        type: String,
      },
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      // Never send secrets to any client, whatever endpoint returns a user
      transform: (_doc, ret: any) => {
        delete ret.password;
        if (ret.verification) {
          delete ret.verification.otp;
          delete ret.verification.expiresAt;
          delete ret.verification.attempts;
        }
        return ret;
      },
    },
  },
);

userSchema.index(
  { seat: 1 },
  { unique: true, partialFilterExpression: { seat: { $type: 'string' } } },
);

userSchema.pre('save', async function (next) {
  const user = this;
  if (this.isModified('password') && this?.password) {
    user.password = await bcrypt.hash(
      user?.password!,
      Number(config.bcrypt_salt_rounds),
    );
  }

  next();
});

userSchema.statics.isPasswordMatched = async function (
  plainTextPassword,
  hashedPassword,
) {
  return await bcrypt.compare(plainTextPassword, hashedPassword);
};

userSchema.pre('find', function (next) {
  this.where({ isDeleted: false });
  next();
});

userSchema.pre('aggregate', function (next) {
  this.pipeline().unshift({ $match: { isDeleted: false } });
  next();
});

userSchema.statics.isUserExist = async function (email: string) {
  return await User.findOne({ email: email }).select('+password');
};
userSchema.statics.isUserSeatBooked = async function (seat: string) {
  return await User.findOne({ seat: seat }).select('+password');
};

userSchema.statics.IsUserExistId = async function (id: string) {
  return await User.findById(id).select('+password');
};

userSchema.post('save', function (doc) {
  doc.verification.otp = 0;
});

userSchema.post('findOneAndUpdate', function (doc) {
  if (doc) doc.verification.otp = 0;
});

export const User = model<IUser, UserModel>('User', userSchema);
