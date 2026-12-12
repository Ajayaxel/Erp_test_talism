import mongoose from 'mongoose';
import {
  CALL_STATUSES,
  CALL_STATUS_LIST,
  CALL_TYPE_LIST,
} from './call.constants.js';

const callSchema = new mongoose.Schema(
  {
    roomId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    caller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    participants: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      ],
      default: [],
    },
    callType: {
      type: String,
      enum: CALL_TYPE_LIST,
      required: true,
    },
    status: {
      type: String,
      enum: CALL_STATUS_LIST,
      default: CALL_STATUSES.RINGING,
    },
    initiatedAt: {
      type: Date,
      default: Date.now,
    },
    answeredAt: {
      type: Date,
      default: null,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    durationSeconds: {
      type: Number,
      min: 0,
      default: 0,
    },
    endedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    endReason: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

callSchema.index({ caller: 1, createdAt: -1 });
callSchema.index({ receiver: 1, createdAt: -1 });
callSchema.index({ participants: 1, status: 1 });
callSchema.index({ status: 1, initiatedAt: 1 });
callSchema.index({ receiver: 1, status: 1, createdAt: -1 });

export const Call = mongoose.model('Call', callSchema);
