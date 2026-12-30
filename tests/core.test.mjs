import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const csv=await readFile(new URL('../public/data/demo-50k.csv',import.meta.url),'utf8');
test('fixture is deterministic-sized and has 50,000 data rows',()=>{assert.equal(csv.trimEnd().split('\n').length,50001);assert.match(csv.split('\n')[0],/^record_id,account,region,event_date,amount,channel,status,note$/);});
test('checked-in CSV matches the reproducible fixture digest',()=>{assert.equal(createHash('sha256').update(csv).digest('hex'),'c9f30d9b7a023733648fd50fb5dfc4daaf2c1e0705b5e2a149515f218127c125');});
test('matching local parquet fixture exists and is smaller',async()=>{const cs=await stat(new URL('../public/data/demo-50k.csv',import.meta.url));const ps=await stat(new URL('../public/data/demo-50k.parquet',import.meta.url));assert.ok(ps.size<cs.size);});
