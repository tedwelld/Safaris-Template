import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

// Local booking settings live in this file. It is not copied into the repository.
const bookingEnvFile = 'c:\\Users\\tedwell_d\\Downloads\\env download.completed';

export function applyBookingEnvFile() {
  if (!existsSync(bookingEnvFile)) return;
  Object.assign(process.env, parseEnv(readFileSync(bookingEnvFile, 'utf8')));
}
