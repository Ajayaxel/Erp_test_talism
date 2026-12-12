import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: 'global',
    },
    organizationName: {
      type: String,
      trim: true,
      minlength: 2,
      maxlength: 100,
      default: 'OpsCore ERP',
    },
    workStartTime: {
      type: String,
      match: [/^\d{2}:\d{2}$/, 'Work start time must be HH:MM'],
      default: '09:30',
    },
    lateGraceMinutes: {
      type: Number,
      min: 0,
      max: 120,
      default: 15,
    },
    halfDayMinMinutes: {
      type: Number,
      min: 60,
      max: 480,
      default: 240,
    },
    deadlineReminderHours: {
      type: Number,
      min: 1,
      max: 168,
      default: 24,
    },
    enableDeadlineReminders: {
      type: Boolean,
      default: true,
    },
    enableOverdueAlerts: {
      type: Boolean,
      default: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const Settings = mongoose.model('Settings', settingsSchema);
