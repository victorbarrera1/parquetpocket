import * as duckdb from '@duckdb/duckdb-wasm';
import wasmUrl from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url';
import workerUrl from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url';
import './style.css';

const app = document.querySelector('#app');
app.innerHTML = `
<header class="top"><a class="brand" href="#"><span class="brand-mark">p</span><span>parquet<span class="brand-light">pocket</span></span></a><div class="local-pill"><i></i> LOCAL WORKSPACE</div><button class="icon-btn" aria-label="Help" title="Local-first: files are processed in this browser">?</button></header>
<main>
  <section class="hero"><div class="eyebrow"><span>01</span> / INSPECT YOUR DATA</div><h1>Know what’s<br><em>in the file.</em></h1><p class="lede">A small, private workspace for the shape of your data. Open CSV or Parquet and get a clear read on columns, gaps, and duplicates.</p>
  <div class="action-row"><button id="demoBtn" class="button primary"><span>↗</span> Try the 50k demo</button><label class="button secondary file-label"><span>＋</span> Import a file<input id="fileInput" type="file" accept=".csv,.parquet,.pq,text/csv,application/vnd.apache.parquet"></label></div>
  <div class="privacy-note"><span class="check">✓</span><span id="runtimeNote">Waiting for local engine…</span></div></section>
  <section id="workspace" class="workspace hidden">
   <div class="section-head"><div><div class="eyebrow"><span>02</span> / DATA PROFILE</div><h2 id="datasetName">Demo dataset</h2></div><div class="dataset-meta"><span class="status-dot"></span><span id="dataSource">LOCAL FILE</span><span class="divider">/</span><span id="rowCount">— rows</span></div></div>
   <div class="metrics" id="metrics"></div>
   <div class="panel profile-panel"><div class="panel-head"><div><span class="panel-kicker">COLUMN PROFILE</span><p>Types, nulls, and distinct counts are exact. Candidate rules are suggestions only.</p></div><span class="tiny-tag">DuckDB-WASM</span></div><div class="table-wrap"><table><thead><tr><th>FIELD</th><th>TYPE</th><th>NULLS</th><th>DISTINCT</th><th>CANDIDATE RULE</th><th>EXAMPLE</th></tr></thead><tbody id="profileRows"></tbody></table></div></div>
   <div class="lower-grid"><div class="panel"><div class="panel-head"><div><span class="panel-kicker">QUALITY CHECKS</span><p>Simple signals, easy to act on.</p></div></div><div class="quality-list" id="qualityList"></div></div>
   <div class="panel query-panel"><div class="panel-head"><div><span class="panel-kicker">QUICK QUERY</span><p>Read-only SQL against the active table.</p></div><span class="tiny-tag">LOCAL</span></div><textarea id="sqlInput" spellcheck="false">SELECT region, COUNT(*) AS records, ROUND(AVG(amount), 2) AS avg_amount
FROM active_data
GROUP BY region ORDER BY records DESC LIMIT 8;</textarea><div class="query-actions"><button id="runQuery" class="button small dark">Run query ↗</button><span id="queryTiming">—</span></div><div class="query-result" id="queryResult"><span class="muted">Your results appear here.</span></div></div></div>
   <div class="panel bench-panel"><div class="panel-head"><div><span class="panel-kicker">FORMAT CHECK</span><p>Same aggregate over the bundled CSV and Parquet fixtures. Timings are measured in this browser session.</p></div><button id="benchBtn" class="button small secondary">Run comparison</button></div><div class="bench-grid"><div class="bench-cell"><span>CSV SIZE</span><strong id="csvSize">—</strong><small id="csvTime">cold — / warm —</small></div><div class="bench-cell"><span>PARQUET SIZE</span><strong id="parquetSize">—</strong><small id="parquetTime">cold — / warm —</small></div><div class="bench-cell"><span>AGGREGATE PARITY</span><strong id="parity">Not run</strong><small>Row-for-row canonical JSON comparison</small></div></div></div>
   <div class="export-row"><div><span class="panel-kicker">TAKE IT WITH YOU</span><p>Download the active table in CSV or Parquet format.</p></div><div class="export-buttons"><button id="exportCsv" class="button secondary small">↓ Export CSV</button><button id="exportParquet" class="button secondary small">↓ Export Parquet</button></div></div>
  </section>
  <section class="import-guide"><div class="guide-no">A.</div><div><span class="panel-kicker">A GENTLE START</span><h3>Drop a file. Get oriented.</h3><p>Choose a local <code>.csv</code> or <code>.parquet</code> file. The profiler infers types, counts null and distinct values, and looks for repeated full rows. Nothing is sent to an upload endpoint.</p></div><div class="guide-no">B.</div><div><span class="panel-kicker">BUILT FOR CHECKING</span><h3>Compare before you commit.</h3><p>Run the bundled fixtures through the same aggregate. Cold and warm query timings are shown separately, with exact-result parity alongside file sizes.</p></div></section>
  <footer><span>PARQUETPOCKET <b>·</b> 0.1.0</span><span>Made for the data that stays yours.</span><span>DuckDB-WASM · MIT code</span></footer>
</main><div id="toast" class="toast" role="status"></div>`;

const $ = s => document.querySelector(s);
let db, conn, activeName = 'active_data', sourceBytes = 0, sourceType = '';
const fmt = n => new Intl.NumberFormat('en-US').format(Number(n));
const ident = s => `\"${s.replaceAll('\"','\"\"')}\"`;
const prettyBytes = n => n < 1e6 ? `${(n/1000).toFixed(1)} KB` : `${(n/1e6).toFixed(2)} MB`;
const toast = (s) => { const t=$('#toast'); t.textContent=s; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2800); };
function sqlString(s){ return `'${s.replaceAll("'", "''")}'`; }
async function initDB(path=':memory:') {
  if (conn) await conn.close();
  if (db) await db.terminate();
  const bundle = {mainModule: wasmUrl, mainWorker: workerUrl};
  const logger = new duckdb.ConsoleLogger(duckdb.LogLevel.WARNING);
  const worker = new Worker(bundle.mainWorker);
  db = new duckdb.AsyncDuckDB(logger, worker);
  await db.instantiate(bundle.mainModule);
  await db.open({path}); conn = await db.connect();
  await conn.query("SET custom_extension_repository = '/ext'"); await conn.query('LOAD parquet');
  $('#runtimeNote').textContent = 'DuckDB-WASM is running here. Files remain in this browser session.';
}
await initDB().catch(err=>{ $('#runtimeNote').textContent=`Engine could not start: ${err.message}`; console.error(err); });

async function registerBytes(name, bytes) { await db.registerFileBuffer(name, bytes); }
async function setTableFromPath(fileName, type, displayName, bytes) {
  const scan = type === 'parquet' ? `read_parquet(${sqlString(fileName)})` : `read_csv_auto(${sqlString(fileName)}, header=true, sample_size=-1)`;
  await conn.query(`DROP TABLE IF EXISTS active_data`);
  await conn.query(`CREATE TABLE active_data AS SELECT * FROM ${scan}`);
  activeName=displayName; sourceBytes=bytes; sourceType=type;
  await renderProfile();
}
async function renderProfile() {
  $('#workspace').classList.remove('hidden'); $('#datasetName').textContent=activeName; $('#dataSource').textContent=sourceType.toUpperCase();
  const count = await conn.query('SELECT COUNT(*)::BIGINT AS n FROM active_data');
  const rows=Number(count.toArray()[0].n); $('#rowCount').textContent=`${fmt(rows)} rows`;
  const schema = await conn.query('DESCRIBE active_data');
  const cols=schema.toArray().map(x=>x.column_name);
  const profiles=[];
  for (const col of cols) {
    const q=`SELECT COUNT(*) FILTER (WHERE ${ident(col)} IS NULL)::BIGINT AS "nulls", COUNT(DISTINCT ${ident(col)})::BIGINT AS "distincts", MIN(CAST(${ident(col)} AS VARCHAR))::VARCHAR AS "example" FROM active_data`;
    const x=(await conn.query(q)).toArray()[0]; profiles.push({name:col,type:schema.toArray().find(y=>y.column_name===col).column_type,nulls:Number(x.nulls),distincts:Number(x.distincts),example:x.example});
  }
  const duplicate=(await conn.query(`SELECT COUNT(*)::BIGINT duplicates FROM (SELECT ${cols.map(ident).join(',')} FROM active_data GROUP BY ALL HAVING COUNT(*) > 1)`)).toArray()[0];
  const nullTotal=profiles.reduce((a,x)=>a+x.nulls,0), fieldsWithNull=profiles.filter(x=>x.nulls>0).length;
  $('#metrics').innerHTML=`<div class="metric"><span>ROWS</span><strong>${fmt(rows)}</strong><small>in this file</small></div><div class="metric"><span>FIELDS</span><strong>${cols.length}</strong><small>inferred columns</small></div><div class="metric"><span>NULL CELLS</span><strong>${fmt(nullTotal)}</strong><small>${fieldsWithNull} fields have gaps</small></div><div class="metric"><span>REPEATED ROW GROUPS</span><strong>${fmt(duplicate.duplicates)}</strong><small>distinct row values repeated</small></div>`;
  $('#profileRows').innerHTML=profiles.map(p=>`<tr><td><b>${escapeHtml(p.name)}</b></td><td><span class="type-pill">${escapeHtml(p.type)}</span></td><td>${fmt(p.nulls)} <span class="subtle">(${rows?((p.nulls/rows)*100).toFixed(1):0}%)</span></td><td>${fmt(p.distincts)}</td><td><span class="type-pill">${p.nulls===0?(p.distincts===rows?'UNIQUE · NOT NULL candidate':'NOT NULL candidate'):'—'}</span></td><td class="example">${escapeHtml(String(p.example ?? 'NULL').slice(0,42))}</td></tr>`).join('');
  $('#qualityList').innerHTML=`<div class="quality-row"><span class="quality-icon ${nullTotal?'warn':'ok'}">${nullTotal?'!':'✓'}</span><div><b>${nullTotal?`${fmt(nullTotal)} empty cells found`:'No empty cells found'}</b><small>${fieldsWithNull?`${fieldsWithNull} of ${cols.length} fields contain nulls.`:'All fields have values.'}</small></div><span class="quality-value">${fieldsWithNull} fields</span></div><div class="quality-row"><span class="quality-icon ${Number(duplicate.duplicates)?'warn':'ok'}">${Number(duplicate.duplicates)?'!':'✓'}</span><div><b>${Number(duplicate.duplicates)?'Repeated full rows found':'No repeated full rows found'}</b><small>Rows are compared across every field.</small></div><span class="quality-value">${fmt(duplicate.duplicates)} groups</span></div><div class="quality-row"><span class="quality-icon ok">✓</span><div><b>Schema inferred</b><small>Detected ${cols.length} fields from local data.</small></div><span class="quality-value">${cols.length} fields</span></div>`;
}
function escapeHtml(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function formatQueryValue(value, field){
  if(value===null||value===undefined)return 'NULL';
  const type=field?.type;
  if(value?.constructor?.name==='DecimalBigNum'&&type?.constructor?.name==='Decimal'&&Number.isInteger(type.scale)){
    const scale=type.scale,raw=value.toString(),negative=raw.startsWith('-'),digits=(negative?raw.slice(1):raw);
    if(scale<0)return `${negative?'-':''}${digits}${'0'.repeat(-scale)}`;
    const padded=digits.padStart(scale+1,'0');
    return `${negative?'-':''}${scale?`${padded.slice(0,-scale)}.${padded.slice(-scale)}`:padded}`;
  }
  return String(value);
}
async function loadDemo() {
  try {
    toast('Loading bundled local fixtures…');
    const [csvResp,pqResp]=await Promise.all([fetch('/data/demo-50k.csv'),fetch('/data/demo-50k.parquet')]);
    if(!csvResp.ok||!pqResp.ok) throw new Error('Bundled fixture is missing. Run npm run dataset first.');
    const [csv,pq]=await Promise.all([csvResp.arrayBuffer(),pqResp.arrayBuffer()]); const csvBytes=csv.byteLength, parquetBytes=pq.byteLength; window.__fixtureBytes={csv:csvBytes,pq:parquetBytes};
    await registerBytes('demo.csv',new Uint8Array(csv)); await registerBytes('demo.parquet',new Uint8Array(pq));
    await setTableFromPath('demo.csv','csv','Fictional activity · 50k',csv.byteLength);
    $('#csvSize').textContent=`${(csvBytes/1e6).toFixed(2)} MB`; $('#parquetSize').textContent=`${(parquetBytes/1000).toFixed(1)} KB`;
    toast('50,000 local demo rows are ready.');
  } catch(e){toast(e.message); console.error(e);}
}
$('#demoBtn').addEventListener('click',loadDemo);
$('#fileInput').addEventListener('change',async e=>{const file=e.target.files?.[0]; if(!file)return; try {const type=file.name.toLowerCase().endsWith('.parquet')||file.name.toLowerCase().endsWith('.pq')?'parquet':'csv'; await registerBytes(file.name,new Uint8Array(await file.arrayBuffer())); await setTableFromPath(file.name,type,file.name,file.size); toast('File profiled locally.');}catch(err){toast(`Could not read file: ${err.message}`); console.error(err);} e.target.value='';});
$('#runQuery').addEventListener('click',async()=>{try {const sql=$('#sqlInput').value.trim(); if(!/^\s*(select|with)\b/i.test(sql)) throw new Error('Only SELECT and WITH queries are allowed.'); if(/https?:\/\/|ftp:\/\/|s3:\/\/|gcs:\/\/|\b(?:read_csv|read_csv_auto|read_parquet|read_json|httpfs)\s*\(/i.test(sql)) throw new Error('Remote and file-scanning functions are disabled in Quick Query. Query active_data instead.'); const start=performance.now(); const result=await conn.query(sql); const elapsed=performance.now()-start; const arr=result.toArray(); $('#queryTiming').textContent=`${elapsed.toFixed(1)} ms · ${arr.length} rows`; if(!arr.length){$('#queryResult').innerHTML='<span class="muted">Query returned no rows.</span>';return;} const fields=result.schema.fields; const keys=Object.keys(arr[0]); $('#queryResult').innerHTML=`<div class="table-wrap"><table><thead><tr>${keys.map(x=>`<th>${escapeHtml(x)}</th>`).join('')}</tr></thead><tbody>${arr.slice(0,30).map(r=>`<tr>${keys.map((k,i)=>`<td>${escapeHtml(formatQueryValue(r[k],fields[i]))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}catch(e){$('#queryTiming').textContent='Query error'; $('#queryResult').textContent=e.message;}});
$('#benchBtn').addEventListener('click',async()=>{try{const q=`SELECT region, channel, COUNT(*)::BIGINT n, ROUND(SUM(amount),2) total FROM %SCAN% GROUP BY region, channel ORDER BY region NULLS FIRST, channel NULLS FIRST`; const scan={csv:"read_csv_auto('demo.csv', header=true, sample_size=-1)",parquet:"read_parquet('demo.parquet')"}; const run=async fmt=>{const t=performance.now();const res=await conn.query(q.replace('%SCAN%',scan[fmt]));return {ms:performance.now()-t,rows:res.toArray()};};
  $('#parity').textContent='Running aggregate…'; const c0=await run('csv'); const c1=await run('csv'); const p0=await run('parquet'); const p1=await run('parquet');
  const canon=x=>JSON.stringify(x.map(r=>Object.fromEntries(Object.entries(r).sort(([a],[b])=>a.localeCompare(b)))),(_,v)=>typeof v==='bigint'?v.toString():v);
  const same=canon(c0.rows)===canon(p0.rows); $('#csvTime').textContent=`first ${c0.ms.toFixed(1)} ms / warm ${c1.ms.toFixed(1)} ms`; $('#parquetTime').textContent=`first ${p0.ms.toFixed(1)} ms / warm ${p1.ms.toFixed(1)} ms`; $('#parity').textContent=same?'Exact match':'Mismatch'; $('#parity').className=same?'good-text':'bad-text'; toast('Format comparison completed in this browser.');
}catch(e){$('#parity').textContent='Failed';toast(`Comparison failed: ${e.message}`);console.error(e);}});
function download(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
$('#exportCsv').addEventListener('click',async()=>{try{const res=await conn.query('SELECT * FROM active_data');const rows=res.toArray();if(!rows.length){toast('No rows to export.');return;}const keys=Object.keys(rows[0]);const csv=[keys.join(','),...rows.map(r=>keys.map(k=>`"${String(r[k]??'').replaceAll('"','""')}"`).join(','))].join('\n');download('parquet-pocket-export.csv',new Blob([csv],{type:'text/csv'}));}catch(e){toast(e.message);}});
$('#exportParquet').addEventListener('click',async()=>{try{await conn.query("COPY (SELECT * FROM active_data) TO 'export.parquet' (FORMAT PARQUET, COMPRESSION ZSTD)");const buf=await db.copyFileToBuffer('export.parquet');download('parquet-pocket-export.parquet',new Blob([buf],{type:'application/vnd.apache.parquet'}));await db.dropFile('export.parquet');toast('Parquet export downloaded.');}catch(e){toast(`Parquet export failed: ${e.message}`);}});
