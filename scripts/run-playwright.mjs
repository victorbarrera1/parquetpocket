import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
const localBrowser = resolve('.playwright');
const env = { ...process.env };
if (!env.PLAYWRIGHT_BROWSERS_PATH && existsSync(localBrowser)) env.PLAYWRIGHT_BROWSERS_PATH = localBrowser;
const result = spawnSync(process.execPath, [resolve('node_modules/playwright/cli.js'), 'test', ...process.argv.slice(2)], { stdio: 'inherit', env });
process.exit(result.status ?? 1);
