import {
  ACTIVITY_ACTIONS,
  ACTIVITY_ENTITIES,
  JOB_NAMES,
  JOB_QUEUES,
  NOTIFICATION_TYPES,
  USER_ROLES,
  USER_ROLE_LIST,
  USER_STATUSES,
} from '../../constants/index.js';
import { enqueueJob } from '../../jobs/queues.js';
import { cache, generateTemporaryPassword, hashPassword, sendEmail } from '../../utils/index.js';
import { recordActivity } from '../activityLogs/activityLog.service.js';
import { createNotificationsForUsers } from '../notifications/notification.service.js';
import { User } from './user.model.js';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

export const sendWelcomeEmailDirect = async ({ name, email, role, department }) => {
  const roleLabel = role === USER_ROLES.SUPER_ADMIN ? 'Super Admin' : 'Employee';
  const subject = 'Welcome to OpsCore ERP — Your Account Is Ready';
  const text = [
    `Hello ${name},`,
    '',
    `Your ${roleLabel} account (${department || 'Operations'}) has been created on OpsCore ERP.`,
    'Please sign in using the temporary credentials provided securely by your administrator and change your password on your first login.',
    '',
    'Regards,',
    'OpsCore ERP Team',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; color: #1f2937; line-height: 1.5;">
      <h2 style="color: #158C9B;">Welcome to OpsCore ERP, ${name}</h2>
      <p>Your <strong>${roleLabel}</strong> account in <strong>${department || 'Operations'}</strong> has been created.</p>
      <p>Please sign in with the temporary credentials shared securely by your administrator and update your password on first login.</p>
      <p style="margin-top: 20px; font-size: 12px; color: #6b7280;">OpsCore ERP Platform</p>
    </div>
  `;

  return sendEmail({ to: email, subject, text, html });
};

export const processWelcomeEmailJob = async (job) => {
  await job.updateProgress?.(20);
  const result = await sendWelcomeEmailDirect(job.data);
  await job.updateProgress?.(100);
  return result;
};

export const processBulkUserImportJob = async (job) => {
  const { rows = [], actorId = null } = job.data || {};
  const createdUsers = [];
  const errors = [];

  for (let idx = 0; idx < rows.length; idx += 1) {
    const raw = rows[idx] || {};
    const name = typeof raw.name === 'string' ? raw.name.trim() : '';
    const email = typeof raw.email === 'string' ? raw.email.trim().toLowerCase() : '';
    const department =
      typeof raw.department === 'string' && raw.department.trim()
        ? raw.department.trim()
        : 'Operations';
    const role = USER_ROLE_LIST.includes(raw.role) ? raw.role : USER_ROLES.USER;
    const designation = typeof raw.designation === 'string' ? raw.designation.trim() : '';
    const phone = typeof raw.phone === 'string' ? raw.phone.trim() : '';

    if (name.length < 2 || name.length > 80 || !EMAIL_REGEX.test(email)) {
      errors.push({
        row: idx + 1,
        email: email || '(missing)',
        reason: 'Invalid name or email format',
      });
    } else {
      const exists = await User.exists({ email });
      if (exists) {
        errors.push({
          row: idx + 1,
          email,
          reason: 'Email already exists',
        });
      } else {
        const temporaryPassword = generateTemporaryPassword(12);
        const password = await hashPassword(temporaryPassword);

        const created = await User.create({
          name,
          email,
          password,
          role,
          department,
          designation,
          phone,
          status: USER_STATUSES.ACTIVE,
          mustChangePassword: true,
        });

        createdUsers.push({
          _id: String(created._id),
          name: created.name,
          email: created.email,
          department: created.department,
          role: created.role,
          temporaryPassword,
        });

        await enqueueJob(
          JOB_QUEUES.EMAILS,
          JOB_NAMES.SEND_WELCOME_EMAIL,
          {
            userId: String(created._id),
            name: created.name,
            email: created.email,
            department: created.department,
            role: created.role,
          },
          { fallback: sendWelcomeEmailDirect }
        );
      }
    }

    const pct = Math.round(((idx + 1) / Math.max(rows.length, 1)) * 100);
    await job.updateProgress?.(pct);
  }

  const sideEffects = [cache.delByPrefix('dashboard:')];

  if (actorId) {
    sideEffects.push(
      recordActivity({
        actorId,
        action: ACTIVITY_ACTIONS.BULK_USERS_IMPORTED,
        entityType: ACTIVITY_ENTITIES.USER,
        entityId: null,
        description: `Bulk imported ${createdUsers.length} user(s) (${errors.length} skipped)`,
        metadata: { total: rows.length, importedCount: createdUsers.length, skippedCount: errors.length },
      }),
      createNotificationsForUsers({
        recipientIds: [actorId],
        senderId: actorId,
        type: NOTIFICATION_TYPES.ANNOUNCEMENT,
        title: 'Bulk user import finished',
        message: `Imported ${createdUsers.length} of ${rows.length} user accounts (${errors.length} skipped).`,
        entityType: 'user',
      })
    );
  }

  await Promise.all(sideEffects);

  return {
    total: rows.length,
    importedCount: createdUsers.length,
    skippedCount: errors.length,
    createdUsers,
    errors,
  };
};
