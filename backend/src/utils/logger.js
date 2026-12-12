import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const logDir = path.resolve(__dirname, '../../logs');

if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

const formatLog = (level, message, meta) => {
  const timestamp = new Date().toISOString();
  const base = `[${timestamp}] [${level.toUpperCase()}] ${message}`;
  return meta ? `${base} ${JSON.stringify(meta)}` : base;
};

const appendToFile = (filename, line) => {
  const filePath = path.join(logDir, filename);
  fs.appendFile(filePath, `${line}\n`, (err) => {
    if (err) {
      console.error('Failed to write log file:', err.message);
    }
  });
};

export const logger = {
  info(message, meta) {
    const line = formatLog('info', message, meta);
    console.log(line);
    appendToFile('app.log', line);
  },
  warn(message, meta) {
    const line = formatLog('warn', message, meta);
    console.warn(line);
    appendToFile('app.log', line);
  },
  error(message, meta) {
    const line = formatLog('error', message, meta);
    console.error(line);
    appendToFile('error.log', line);
    appendToFile('app.log', line);
  },
  httpStream: {
    write(message) {
      const cleaned = message.trim();
      const line = formatLog('http', cleaned);
      console.log(line);
      appendToFile('access.log', line);
    },
  },
};
