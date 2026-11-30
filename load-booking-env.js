import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

// Local booking settings live in the ignored project-local .env.local file.
const bookingEnvFile = new URL('./.env.local', import.meta.url);

export function applyBookingEnvFile() {
  if (!existsSync(bookingEnvFile)) return;
  Object.assign(process.env, parseEnv(readFileSync(bookingEnvFile, 'utf8')));
}
