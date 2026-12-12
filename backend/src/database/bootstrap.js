import { env } from '../config/index.js';
import { USER_ROLES, USER_STATUSES } from '../constants/index.js';
import { User } from '../modules/users/user.model.js';
import { hashPassword, logger } from '../utils/index.js';

/**
 * Ensure the configured Super Admin account exists on startup.
 */
export const ensureBootstrapAdmin = async () => {
  const { name, email, password } = env.bootstrapAdmin;
  if (!email || !password) return;

  const normalizedEmail = email.trim().toLowerCase();
  const existingByEmail = await User.exists({ email: normalizedEmail });
  if (existingByEmail) return;

  if (normalizedEmail !== 'admin@erp.local') {
    await User.deleteOne({ email: 'admin@erp.local', role: USER_ROLES.SUPER_ADMIN });
  }

  const hashedPassword = await hashPassword(password);
  await User.create({
    name,
    email: normalizedEmail,
    password: hashedPassword,
    role: USER_ROLES.SUPER_ADMIN,
    department: 'Administration',
    status: USER_STATUSES.ACTIVE,
    mustChangePassword: false,
  });

  logger.info(`Bootstrapped Super Admin account (${normalizedEmail})`);
};
