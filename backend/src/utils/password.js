import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const SALT_ROUNDS = 10;
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%&*?';
const ALL_CHARS = UPPER + LOWER + DIGITS + SYMBOLS;

const pickChar = (charset) => charset[crypto.randomInt(0, charset.length)];

/**
 * Generate a cryptographically random temporary password containing mixed character classes.
 * @param {number} [length=12]
 */
export const generateTemporaryPassword = (length = 12) => {
  const chars = [pickChar(UPPER), pickChar(LOWER), pickChar(DIGITS), pickChar(SYMBOLS)];
  for (let i = chars.length; i < length; i += 1) {
    chars.push(pickChar(ALL_CHARS));
  }

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
};

export const hashPassword = (plainPassword) => bcrypt.hash(plainPassword, SALT_ROUNDS);

export const comparePassword = (plainPassword, hashedPassword) =>
  bcrypt.compare(plainPassword, hashedPassword);
