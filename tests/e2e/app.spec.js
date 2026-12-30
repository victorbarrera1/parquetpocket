import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

test('profiles local CSV, compares Parquet exactly, and records zero data egress', async ({page,browser})=>{
  const requests=[]; page.on('request',req=>requests.push({url:req.url(),method:req.method(),type:req.resourceType()}));
  await page.goto('/');
  await expect(page.locator('#runtimeNote')).toContainText('DuckDB-WASM is running here', {timeout:60000});
  await page.getByRole('button',{name:/Try the 50k demo/}).click();
  await expect(page.locator('#rowCount')).toHaveText('50,000 rows',{timeout:60000});
  await expect(page.locator('#profileRows tr')).toHaveCount(8);
  await page.getByRole('button',{name:'Run comparison'}).click();
  await expect(page.locator('#parity')).toHaveText('Exact match',{timeout:60000});
  await expect(page.locator('#csvSize')).toHaveText('3.92 MB'); await expect(page.locator('#parquetSize')).toHaveText('195.3 KB');
  await writeFile('artifacts/benchmark.json',JSON.stringify({rows:50000,csvBytes:3915981,parquetBytes:195256,csvSize:await page.locator('#csvSize').innerText(),parquetSize:await page.locator('#parquetSize').innerText(),csvQueryTimes:await page.locator('#csvTime').innerText(),parquetQueryTimes:await page.locator('#parquetTime').innerText(),aggregateParity:await page.locator('#parity').innerText(),engine:'DuckDB-WASM npm 1.32.0 (SELECT version() reported DuckDB v1.4.3)',browser:`Chromium ${browser.version()}`,userAgent:await page.evaluate(()=>navigator.userAgent),ranAt:new Date().toISOString(),timingDefinition:'first scan, then immediate warm rerun in the same page session'},null,2));
  await page.getByRole('button',{name:/Run query/}).click();
  await expect(page.locator('#queryResult tbody tr')).toHaveCount(6);
  const base=new URL('http://127.0.0.1:4173');
  const external=requests.filter(r=>new URL(r.url).origin!==base.origin);
  expect(external).toEqual([]);
  await mkdir('artifacts',{recursive:true});
  await writeFile('artifacts/egress-trace.json',JSON.stringify({browser:'Playwright Chromium',baseOrigin:base.origin,externalRequests:external,requests:requests.map(r=>({...r,origin:new URL(r.url).origin,path:new URL(r.url).pathname})),datasetRequests:requests.filter(r=>new URL(r.url).pathname.startsWith('/data/'))},null,2));
  await page.screenshot({path:'artifacts/demo.png',fullPage:true});
});

test('imports the bundled Parquet fixture', async ({page})=>{
  await page.goto('/'); await expect(page.locator('#runtimeNote')).toContainText('DuckDB-WASM is running here',{timeout:60000});
  await page.locator('#fileInput').setInputFiles('public/data/demo-50k.parquet');
  await expect(page.locator('#rowCount')).toHaveText('50,000 rows',{timeout:60000});
  await expect(page.locator('#profileRows tr')).toHaveCount(8);
});

test('downloads usable CSV and Parquet exports', async ({page})=>{
  await page.goto('/'); await expect(page.locator('#runtimeNote')).toContainText('DuckDB-WASM is running here',{timeout:60000});
  await page.getByRole('button',{name:/Try the 50k demo/}).click(); await expect(page.locator('#rowCount')).toHaveText('50,000 rows',{timeout:60000});
  for (const [button,expected,magic] of [['Export CSV','parquet-pocket-export.csv',null],['Export Parquet','parquet-pocket-export.parquet','PAR1']]) {
    const dl=page.waitForEvent('download'); await page.getByRole('button',{name:new RegExp(button)}).click(); const download=await dl; expect(download.suggestedFilename()).toBe(expected); const file=await download.path(); if(magic){const {readFile}=await import('node:fs/promises');const bytes=await readFile(file);expect(bytes.subarray(0,4).toString()).toBe(magic);expect(bytes.subarray(-4).toString()).toBe(magic);}
  }
});

test('imports decimal CSV and displays exact decimal query values', async ({page})=>{
  await page.goto('/');
  await expect(page.locator('#runtimeNote')).toContainText('DuckDB-WASM is running here',{timeout:60000});
  await page.locator('#fileInput').setInputFiles({
    name:'review-fixture.csv',mimeType:'text/csv',
    buffer:Buffer.from('record_id,region,amount\n1,North,12.50\n2,North,-2.75\n3,South,0.00\n4,West,1000000.01\n')
  });
  await expect(page.locator('#rowCount')).toHaveText('4 rows',{timeout:60000});
  await page.locator('#sqlInput').fill('SELECT region, COUNT(*) AS n, SUM(CAST(amount AS DECIMAL(18,2))) AS total FROM active_data GROUP BY region ORDER BY region');
  await page.locator('#runQuery').click();
  const result=page.locator('#queryResult');
  await expect(result).toContainText('9.75');
  await expect(result).toContainText('0.00');
  await expect(result).toContainText('1000000.01');
});
