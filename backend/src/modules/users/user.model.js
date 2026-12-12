import mongoose from 'mongoose';
import {
  USER_ROLES,
  USER_ROLE_LIST,
  USER_STATUSES,
  USER_STATUS_LIST,
} from '../../constants/index.js';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },
    role: {
      type: String,
      enum: USER_ROLE_LIST,
      default: USER_ROLES.USER,
    },
    department: {
      type: String,
      trim: true,
      default: 'Operations',
    },
    designation: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
      default: '',
    },
    avatarUrl: {
      type: String,
      trim: true,
      default: '',
    },
    preferences: {
      emailNotifications: {
        type: Boolean,
        default: true,
      },
      compactMode: {
        type: Boolean,
        default: false,
      },
      defaultNavLayout: {
        type: String,
        enum: ['topnav', 'sidebar'],
        default: 'topnav',
      },
    },
    status: {
      type: String,
      enum: USER_STATUS_LIST,
      default: USER_STATUSES.ACTIVE,
    },
    mustChangePassword: {
      type: Boolean,
      default: true,
    },
    refreshTokenHash: {
      type: String,
      select: false,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.refreshTokenHash;
        return ret;
      },
    },
  }
);

userSchema.index({ role: 1, status: 1 });
userSchema.index({ name: 'text', email: 'text', department: 'text' });

export const User = mongoose.model('User', userSchema);
