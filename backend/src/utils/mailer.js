import nodemailer from 'nodemailer';
import { env } from '../config/index.js';
import { logger } from './logger.js';

let cachedTransporter = null;

const getTransporter = () => {
  if (cachedTransporter) return cachedTransporter;

  if (env.smtp.host) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: env.smtp.user
        ? {
            user: env.smtp.user,
            pass: env.smtp.pass,
          }
        : undefined,
    });
  } else {
    cachedTransporter = nodemailer.createTransport({ jsonTransport: true });
  }

  return cachedTransporter;
};

export const sendEmail = async ({ to, subject, html, text }) => {
  const transporter = getTransporter();
  const info = await transporter.sendMail({
    from: env.smtp.from,
    to,
    subject,
    html,
    text,
  });

  const mode = env.smtp.host ? 'smtp' : 'preview-json';
  logger.info('Email dispatched', {
    mode,
    to,
    subject,
    messageId: info.messageId,
  });

  return {
    delivered: true,
    mode,
    messageId: info.messageId,
  };
};
