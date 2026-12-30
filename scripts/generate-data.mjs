import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rows = Number(process.argv[2] || 50000);
if (!Number.isInteger(rows) || rows < 50000 || rows > 300000) throw new Error('Rows must be an integer from 50,000 to 300,000');
const csv = ['record_id,account,region,event_date,amount,channel,status,note'];
const regions = ['North','South','East','West','Central'];
const channels = ['web','store','partner','mobile'];
const statuses = ['settled','pending','refunded'];
for (let i = 0; i < rows; i++) {
  // A stable duplicate every 997th row creates realistic key collisions without randomness.
  const source = i > 0 && i % 997 === 0 ? i - 1 : i;
  const region = source % 83 === 0 ? '' : regions[(source * 7 + Math.floor(source / 13)) % regions.length];
  const amount = source % 71 === 0 ? '' : ((source * 7919) % 125000) / 100;
  const note = source % 9 === 0 ? '' : `batch-${String(source % 29).padStart(2, '0')}`;
  const day = (source % 365) + 1;
  const date = new Date(Date.UTC(2024, 0, day)).toISOString().slice(0, 10);
  const values = [source + 1, `acct-${String((source * 17) % 2400).padStart(4, '0')}`, region, date, amount, channels[(source * 3) % channels.length], statuses[(source * 11) % statuses.length], note];
  csv.push(values.map(v => `"${String(v).replaceAll('"','""')}"`).join(','));
}
await mkdir(path.join(root, 'public/data'), { recursive: true });
await writeFile(path.join(root, 'public/data/demo-50k.csv'), csv.join('\n') + '\n');
console.log(JSON.stringify({ rows, bytes: Buffer.byteLength(csv.join('\n') + '\n') }));
