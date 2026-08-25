const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 4174);
const db = new DatabaseSync(path.join(ROOT, 'etf-costs.sqlite'));

db.exec(`
  CREATE TABLE IF NOT EXISTS etfs (
    code TEXT PRIMARY KEY, company TEXT NOT NULL, name TEXT NOT NULL,
    index_key TEXT NOT NULL, index_name TEXT NOT NULL,
    base_fee REAL NOT NULL, extra_cost REAL NOT NULL, trade_fee REAL NOT NULL,
    disclosure_date TEXT NOT NULL, source_url TEXT NOT NULL, is_sample INTEGER DEFAULT 1,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_etfs_index ON etfs(index_key);
`);

const columns = new Set(db.prepare('PRAGMA table_info(etfs)').all().map(x=>x.name));
for (const [name, definition] of [
  ['group_key', "TEXT NOT NULL DEFAULT ''"], ['hedge_type', "TEXT NOT NULL DEFAULT 'UNHEDGED'"],
  ['return_type', "TEXT NOT NULL DEFAULT 'PR'"], ['leverage', 'REAL NOT NULL DEFAULT 1'],
  ['replication', "TEXT NOT NULL DEFAULT 'PHYSICAL'"]
]) if (!columns.has(name)) db.exec(`ALTER TABLE etfs ADD COLUMN ${name} ${definition}`);

const seed = [
 ['360750','미래에셋자산운용','TIGER 미국S&P500','sp500_pr_uh_1x','미국 S&P 500 · 환노출 · PR',.0068,.0800,.0513,'2025-02-14','https://www.youtube.com/watch?v=x1AU9mCqXZc'],
 ['379800','삼성자산운용','KODEX 미국S&P500','sp500_pr_uh_1x','미국 S&P 500 · 환노출 · PR',.0062,.0676,.0345,'2025-05-07','https://www.samsungfund.com/etf/lounge/notice-view.do?no=66913'],
 ['360200','한국투자신탁운용','ACE 미국S&P500','sp500_pr_uh_1x','미국 S&P 500 · 환노출 · PR',.0047,.0677,.0325,'2025-07-18','https://www.kbsec.com/go.able?clsfcd=7&gubun=1&idt=20250718&linkcd=s060902030000&seq=10008735'],
 ['379780','KB자산운용','RISE 미국S&P500','sp500_pr_uh_1x','미국 S&P 500 · 환노출 · PR',.0050,.0877,.0504,'2026-03-31','https://www.riseetf.co.kr/upload/cdn/2026/04/09/20260409563535b768954e9.pdf'],
 ['133690','미래에셋자산운용','TIGER 미국나스닥100','nasdaq100_pr_uh_1x','미국 나스닥 100 · 환노출 · PR',.0068,.1200,.0250,'2025-02-14','https://www.youtube.com/watch?v=x1AU9mCqXZc'],
 ['379810','삼성자산운용','KODEX 미국나스닥100','nasdaq100_pr_uh_1x','미국 나스닥 100 · 환노출 · PR',.0062,.0941,.0558,'2025-05-07','https://www.samsungfund.com/etf/lounge/notice-view.do?no=66913'],
 ['367380','한국투자신탁운용','ACE 미국나스닥100','nasdaq100_pr_uh_1x','미국 나스닥 100 · 환노출 · PR',.0062,.0917,.0327,'2025-07-18','https://www.kbsec.com/go.able?clsfcd=7&gubun=1&idt=20250718&linkcd=s060902030000&seq=10008735'],
 ['368590','KB자산운용','RISE 미국나스닥100','nasdaq100_pr_uh_1x','미국 나스닥 100 · 환노출 · PR',.0060,.1194,.0355,'2026-03-31','https://www.riseetf.co.kr/upload/cdn/2026/04/09/20260409da7dd565ed0240c.pdf']
];
db.prepare('DELETE FROM etfs WHERE is_sample=1').run();
const insert = db.prepare(`INSERT OR IGNORE INTO etfs
  (code,company,name,index_key,index_name,group_key,hedge_type,return_type,leverage,replication,base_fee,extra_cost,trade_fee,disclosure_date,source_url,is_sample)
  VALUES (?,?,?,?,?,?,'UNHEDGED','PR',1,'PHYSICAL',?,?,?,?,?,0)`);
for (const x of seed) insert.run(x[0],x[1],x[2],x[3],x[4],x[3],x[5],x[6],x[7],x[8],x[9]);

function json(res, status, body) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(body));
}
function body(req) { return new Promise((resolve,reject)=>{let raw='';req.on('data',c=>{raw+=c;if(raw.length>1e6)reject(Error('too large'))});req.on('end',()=>{try{resolve(JSON.parse(raw||'{}'))}catch(e){reject(e)}});}); }
function etfs(indexKey) { return db.prepare('SELECT code,company,name,index_key,index_name,group_key,hedge_type,return_type,leverage,replication,base_fee,extra_cost,trade_fee,disclosure_date,source_url,is_sample FROM etfs WHERE group_key=? ORDER BY name').all(indexKey); }
function safeStatic(url,res) {
  const pathname = url === '/' ? '/index.html' : url;
  const file = path.join(ROOT, path.normalize(pathname).replace(/^(\.\.[/\\])+/,''));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return false;
  const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'};
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);return true;
}

const server=http.createServer(async(req,res)=>{
  const u=new URL(req.url,`http://${req.headers.host}`);
  try {
    if(req.method==='GET'&&u.pathname==='/api/indices') return json(res,200,db.prepare('SELECT group_key AS value,index_name AS label,COUNT(*) AS count FROM etfs GROUP BY group_key,index_name HAVING COUNT(*) >= 3 ORDER BY index_name').all());
    if(req.method==='GET'&&u.pathname==='/api/etfs') return json(res,200,etfs(u.searchParams.get('index')||'sp500'));
    if(req.method==='GET'&&u.pathname==='/api/meta') return json(res,200,{updatedAt:db.prepare('SELECT MAX(disclosure_date) d FROM etfs').get().d,source:'금융투자협회 전자공시·KRX',sample:Boolean(db.prepare('SELECT MAX(is_sample) s FROM etfs').get().s)});
    if(req.method==='POST'&&u.pathname==='/api/compare'){
      const b=await body(req), amount=Math.max(0,Number(b.amount)||0), years=Math.min(50,Math.max(1,Number(b.years)||10)), rate=Math.min(.5,Math.max(0,(Number(b.returnRate)||0)/100));
      const gross=amount*Math.pow(1+rate,years);
      const result=etfs(String(b.indexKey||'sp500')).map(x=>{const annualCost=(x.base_fee+x.extra_cost+x.trade_fee)/100,value=amount*Math.pow(1+rate-annualCost,years);return {...x,annual_cost:annualCost*100,value,cumulative_cost:gross-value};}).sort((a,b)=>a.annual_cost-b.annual_cost);
      return json(res,200,{assumptions:{amount,years,returnRate:rate*100},result});
    }
    if(req.method==='POST'&&u.pathname==='/api/admin/import'){
      if(!process.env.ADMIN_TOKEN||req.headers.authorization!==`Bearer ${process.env.ADMIN_TOKEN}`) return json(res,401,{error:'관리자 인증이 필요합니다.'});
      const b=await body(req);if(!Array.isArray(b.items)) return json(res,400,{error:'items 배열이 필요합니다.'});
      const up=db.prepare(`INSERT INTO etfs(code,company,name,index_key,index_name,group_key,hedge_type,return_type,leverage,replication,base_fee,extra_cost,trade_fee,disclosure_date,source_url,is_sample) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)
        ON CONFLICT(code) DO UPDATE SET company=excluded.company,name=excluded.name,index_key=excluded.index_key,index_name=excluded.index_name,group_key=excluded.group_key,hedge_type=excluded.hedge_type,return_type=excluded.return_type,leverage=excluded.leverage,replication=excluded.replication,base_fee=excluded.base_fee,extra_cost=excluded.extra_cost,trade_fee=excluded.trade_fee,disclosure_date=excluded.disclosure_date,source_url=excluded.source_url,is_sample=0,updated_at=CURRENT_TIMESTAMP`);
      db.exec('BEGIN');try{for(const x of b.items)up.run(x.code,x.company,x.name,x.indexKey,x.indexName,x.groupKey,x.hedgeType,x.returnType,x.leverage,x.replication,x.baseFee,x.extraCost,x.tradeFee,x.disclosureDate,x.sourceUrl);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
      return json(res,200,{ok:true,imported:b.items.length});
    }
    if(req.method==='GET'&&safeStatic(u.pathname,res))return;
    json(res,404,{error:'Not found'});
  } catch(e){json(res,500,{error:e.message});}
});
server.listen(PORT,'0.0.0.0',()=>console.log(`ETF Cost Lab: http://localhost:${PORT}`));
