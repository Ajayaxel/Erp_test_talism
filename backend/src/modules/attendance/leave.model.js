import mongoose from 'mongoose';
import {
  LEAVE_STATUSES,
  LEAVE_STATUS_LIST,
  LEAVE_TYPES,
  LEAVE_TYPE_LIST,
} from '../../constants/index.js';

const leaveSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    leaveType: {
      type: String,
      enum: LEAVE_TYPE_LIST,
      default: LEAVE_TYPES.CASUAL,
    },
    startDate: {
      type: String,
      required: [true, 'Start date is required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Start date must be in YYYY-MM-DD format'],
    },
    endDate: {
      type: String,
      required: [true, 'End date is required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'End date must be in YYYY-MM-DD format'],
    },
    totalDays: {
      type: Number,
      required: true,
      min: 1,
    },
    reason: {
      type: String,
      required: [true, 'Leave reason is required'],
      trim: true,
      minlength: [3, 'Reason must be at least 3 characters'],
      maxlength: [1000, 'Reason cannot exceed 1000 characters'],
    },
    status: {
      type: String,
      enum: LEAVE_STATUS_LIST,
      default: LEAVE_STATUSES.PENDING,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewNote: {
      type: String,
      trim: true,
      maxlength: [500, 'Review note cannot exceed 500 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

leaveSchema.index({ user: 1, createdAt: -1 });
leaveSchema.index({ status: 1, startDate: 1 });

export const Leave = mongoose.model('Leave', leaveSchema);
