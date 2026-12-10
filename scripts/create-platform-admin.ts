/**
 * Creates (or resets) a Zylen platform admin, from the server's terminal:
 *   npm run cms:create-platform-admin
 * Asks for name, email and password. Without a terminal, set CMS_ADMIN_NAME, CMS_ADMIN_EMAIL
 * and CMS_ADMIN_PASSWORD for the one run. An existing account with that email becomes a
 * platform admin with the new password and is unlocked.
 */
import { createInterface } from 'node:readline';
import { getPayload } from 'payload';
import config from '../src/payload.config';
import { CLI_CREATE_CONTEXT } from '../src/collections/Users';
import { USERS_SLUG } from '../src/constants';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 12;

function ask(question: string, hidden = false): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
  if (hidden && process.stdin.isTTY) {
    const out = rl as unknown as { _writeToOutput: (s: string) => void };
    let prompted = false;
    out._writeToOutput = (s: string) => {
      if (!prompted) {
        process.stdout.write(s);
        prompted = true;
      }
    };
  }
  return new Promise((resolve) =>
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer.trim());
    }),
  );
}

async function main() {
  const name = process.env.CMS_ADMIN_NAME?.trim() || (await ask('Full name: '));
  const email = (process.env.CMS_ADMIN_EMAIL?.trim() || (await ask('Email: '))).toLowerCase();
  let password = process.env.CMS_ADMIN_PASSWORD ?? '';
  if (!password) {
    password = await ask(`Password (at least ${MIN_PASSWORD} characters): `, true);
    if ((await ask('Repeat password: ', true)) !== password) throw new Error('The passwords do not match. Nothing was changed.');
  }
  if (!name) throw new Error('A name is required.');
  if (!EMAIL_RE.test(email)) throw new Error('That does not look like an email address.');
  if (password.length < MIN_PASSWORD) throw new Error(`The password needs at least ${MIN_PASSWORD} characters.`);

  const payload = await getPayload({ config });
  const context = { [CLI_CREATE_CONTEXT]: true };
  const existing = await payload.find({ collection: USERS_SLUG, where: { email: { equals: email } }, limit: 1, overrideAccess: true });
  const found = existing.docs[0];
  if (found) {
    await payload.update({
      collection: USERS_SLUG,
      id: found.id,
      data: { name, platformRole: 'platform-admin', password, loginAttempts: 0, lockUntil: null },
      overrideAccess: true,
      context,
    });
    console.log(`Updated ${email}: platform admin, new password, unlocked. Sign in at /admin/login.`);
  } else {
    await payload.create({
      collection: USERS_SLUG,
      data: { name, email, platformRole: 'platform-admin', password },
      overrideAccess: true,
      context,
    });
    console.log(`Created platform admin ${email}. Sign in at /admin/login.`);
  }
}

// Top-level await: `payload run` calls process.exit(0) as soon as this module's import settles,
// which would cut the prompts off if main() were left running in the background.
await main().then(
  () => process.exit(0),
  (err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  },
);
