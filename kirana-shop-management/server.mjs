import http from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { calculateBill } from './billing.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const dataDir = join(root, 'data');
mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(process.env.KIRANA_DB_PATH || join(dataDir, 'kirana.sqlite'));
db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS categories(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, name TEXT NOT NULL, sku TEXT UNIQUE NOT NULL, barcode TEXT UNIQUE, category_id INTEGER REFERENCES categories(id), unit TEXT NOT NULL DEFAULT 'pcs', purchase_price INTEGER NOT NULL DEFAULT 0, selling_price INTEGER NOT NULL DEFAULT 0, stock REAL NOT NULL DEFAULT 0, low_stock REAL NOT NULL DEFAULT 5, expiry_date TEXT, allow_negative INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS customers(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, phone TEXT, outstanding INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS sales(id INTEGER PRIMARY KEY, invoice_no TEXT UNIQUE NOT NULL, customer_id INTEGER REFERENCES customers(id), customer_name TEXT, subtotal INTEGER NOT NULL, discount INTEGER NOT NULL, total INTEGER NOT NULL, paid INTEGER NOT NULL, due INTEGER NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS sale_items(id INTEGER PRIMARY KEY, sale_id INTEGER NOT NULL REFERENCES sales(id), product_id INTEGER NOT NULL REFERENCES products(id), name TEXT NOT NULL, sku TEXT NOT NULL, qty REAL NOT NULL, unit_price INTEGER NOT NULL, line_total INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY, sale_id INTEGER NOT NULL REFERENCES sales(id), method TEXT NOT NULL, amount INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS stock_movements(id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id), kind TEXT NOT NULL, qty REAL NOT NULL, reference TEXT, note TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS purchases(id INTEGER PRIMARY KEY, reference TEXT UNIQUE NOT NULL, total INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS purchase_items(id INTEGER PRIMARY KEY, purchase_id INTEGER NOT NULL REFERENCES purchases(id), product_id INTEGER NOT NULL REFERENCES products(id), qty REAL NOT NULL, unit_cost INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_products_lookup ON products(name,sku,barcode); CREATE INDEX IF NOT EXISTS idx_sales_created ON sales(created_at);`);

// Existing shops retain their data. Unknown tax rates and MRP remain unset.
for (const [table, columns] of Object.entries({
  products: { gst_bps: 'INTEGER', mrp: 'INTEGER' },
  sales: { gst_amount: 'INTEGER' },
  sale_items: { gst_bps: 'INTEGER', mrp: 'INTEGER', gst_amount: 'INTEGER', discount_share: 'INTEGER', net_total: 'INTEGER' }
})) {
  const present = new Set(db.prepare('PRAGMA table_info(' + table + ')').all().map(column => column.name));
  for (const [name, type] of Object.entries(columns)) if (!present.has(name)) db.exec('ALTER TABLE ' + table + ' ADD COLUMN ' + name + ' ' + type);
}

if (db.prepare('SELECT count(*) n FROM products').get().n === 0) {
  db.exec(`INSERT INTO categories(name) VALUES ('Staples'),('Dairy & Bakery'),('Snacks'),('Household');
  INSERT INTO products(name,sku,barcode,category_id,unit,purchase_price,selling_price,stock,low_stock,expiry_date) VALUES
  ('Basmati Rice 1 kg','ST-1001','8901001001',1,'kg',11200,13500,42,8,NULL),('Toor Dal 1 kg','ST-1002','8901001002',1,'kg',9600,11200,26,6,NULL),('Sunflower Oil 1 L','ST-1003','8901001003',1,'bottle',14200,15800,18,5,NULL),('Whole Milk 500 ml','DB-2001','8901002001',2,'pack',2800,3200,24,8,date('now','+5 days')),('Brown Bread','DB-2002','8901002002',2,'loaf',3800,4500,9,4,date('now','+2 days')),('Masala Chips 50 g','SN-3001','8901003001',3,'pack',1200,1500,55,12,NULL),('Dishwash Liquid 500 ml','HH-4001','8901004001',4,'bottle',6500,7900,12,4,NULL);`);
  for (const p of db.prepare('SELECT id,stock FROM products').all()) db.prepare("INSERT INTO stock_movements(product_id,kind,qty,reference,note) VALUES(?,'opening',?,'OPENING','Initial stock')").run(p.id,p.stock);
  // Illustrative values for the included demo products only. Configure real products before use.
  db.exec(`UPDATE products SET gst_bps=CASE sku WHEN 'ST-1001' THEN 500 WHEN 'ST-1002' THEN 500 WHEN 'ST-1003' THEN 500 WHEN 'DB-2001' THEN 0 WHEN 'DB-2002' THEN 0 WHEN 'SN-3001' THEN 1200 ELSE 1800 END, mrp=selling_price+500;`);
}

const json = (res, status, body) => { res.writeHead(status, { 'content-type':'application/json; charset=utf-8', 'cache-control':'no-store' }); res.end(JSON.stringify(body)); };
const readBody = req => new Promise((resolve,reject)=>{let body='';req.on('data',c=>body+=c);req.on('end',()=>{try{resolve(body?JSON.parse(body):{})}catch{reject(new Error('Invalid JSON'))}});req.on('error',reject)});
const money = n => { const x=Number(n); if(!Number.isSafeInteger(x)||x<0) throw new Error('Prices and payments must be non-negative whole paisa values'); return x; };
const routes = async (req,res) => {
 const url=new URL(req.url,'http://localhost'); const path=url.pathname;
 if(req.method==='GET' && path==='/api/bootstrap') return json(res,200,{products:db.prepare(`SELECT p.*,c.name category FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.active=1 ORDER BY p.name`).all(),categories:db.prepare('SELECT * FROM categories ORDER BY name').all(),stats:{todaySales:db.prepare("SELECT COALESCE(SUM(total),0) n FROM sales WHERE date(created_at)=date('now','localtime')").get().n,todayBills:db.prepare("SELECT count(*) n FROM sales WHERE date(created_at)=date('now','localtime')").get().n,lowStock:db.prepare('SELECT count(*) n FROM products WHERE active=1 AND stock<=low_stock').get().n,due:db.prepare('SELECT COALESCE(SUM(due),0) n FROM sales').get().n}});
 if(req.method==='GET' && path==='/api/products') return json(res,200,db.prepare(`SELECT p.*,c.name category FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.active=1 AND (p.name LIKE ? OR p.sku LIKE ? OR COALESCE(p.barcode,'') LIKE ?) ORDER BY p.name`).all(`%${url.searchParams.get('q')||''}%`,`%${url.searchParams.get('q')||''}%`,`%${url.searchParams.get('q')||''}%`));
 if(req.method==='GET' && path==='/api/sales') return json(res,200,db.prepare(`SELECT s.*,COALESCE(c.name,s.customer_name,'Walk-in customer') customer FROM sales s LEFT JOIN customers c ON c.id=s.customer_id ORDER BY s.id DESC LIMIT 100`).all());
 if(req.method==='GET' && path.startsWith('/api/products/') && path.endsWith('/movements')) {const id=Number(path.split('/')[3]);return json(res,200,db.prepare('SELECT * FROM stock_movements WHERE product_id=? ORDER BY id DESC LIMIT 100').all(id));}
 if(req.method==='GET' && path.startsWith('/api/sales/')) {const id=Number(path.split('/').pop());const sale=db.prepare(`SELECT s.*,COALESCE(c.name,s.customer_name,'Walk-in customer') customer,COALESCE(c.phone,'') phone FROM sales s LEFT JOIN customers c ON c.id=s.customer_id WHERE s.id=?`).get(id); if(!sale)return json(res,404,{error:'Invoice not found'});return json(res,200,{...sale,items:db.prepare('SELECT * FROM sale_items WHERE sale_id=?').all(id),payments:db.prepare('SELECT * FROM payments WHERE sale_id=?').all(id)});}
 if(req.method==='POST' && path==='/api/products') {
  const b=await readBody(req);
  const name=String(b.name||'').trim(), sku=String(b.sku||'').trim()||'SKU-'+Date.now();
  if(!name) throw new Error('Product name is required');
  const gst=b.gst_bps==null?null:Number(b.gst_bps), mrp=b.mrp==null?null:money(b.mrp);
  if(gst!==null&&(!Number.isInteger(gst)||gst<0||gst>10000)) throw new Error('GST must be between 0 and 100 percent');
  const stock=Number(b.stock??0), low=Number(b.low_stock??5);
  if(!Number.isFinite(stock)||!Number.isFinite(low)||stock<0||low<0) throw new Error('Stock and thresholds must be non-negative');
  const values=[name,sku,String(b.barcode||'').trim()||null,b.category_id?Number(b.category_id):null,String(b.unit||'pcs'),money(b.purchase_price),money(b.selling_price),low,b.expiry_date||null,b.allow_negative?1:0,gst,mrp];
  let id;
  db.exec('BEGIN IMMEDIATE');
  try {
   if(b.id) {
    id=Number(b.id);
    const existing=db.prepare('SELECT * FROM products WHERE id=? AND active=1').get(id);
    if(!existing) throw new Error('Product not found');
    if(b.gst_bps===undefined) values[10]=existing.gst_bps;
    if(b.mrp===undefined) values[11]=existing.mrp;
    db.prepare('UPDATE products SET name=?,sku=?,barcode=?,category_id=?,unit=?,purchase_price=?,selling_price=?,low_stock=?,expiry_date=?,allow_negative=?,gst_bps=?,mrp=? WHERE id=?').run(...values,id);
    const delta=stock-existing.stock;
    if(delta) {
     db.prepare('UPDATE products SET stock=stock+? WHERE id=?').run(delta,id);
     db.prepare("INSERT INTO stock_movements(product_id,kind,qty,reference,note) VALUES(?,'adjustment',?,'MANUAL','Product edit stock adjustment')").run(id,delta);
    }
   } else {
    const r=db.prepare('INSERT INTO products(name,sku,barcode,category_id,unit,purchase_price,selling_price,low_stock,expiry_date,allow_negative,gst_bps,mrp,stock) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(...values,stock);
    id=Number(r.lastInsertRowid);
    if(stock) db.prepare("INSERT INTO stock_movements(product_id,kind,qty,reference,note) VALUES(?,'opening',?,'OPENING','Opening stock')").run(id,stock);
   }
   db.exec('COMMIT');
  } catch(e) {db.exec('ROLLBACK');throw e;}
  return json(res,200,{id});
 }
 if(req.method==='DELETE'&&path.startsWith('/api/products/')) {const id=Number(path.split('/').pop());db.prepare('UPDATE products SET active=0 WHERE id=?').run(id);return json(res,200,{ok:true});}
 if(req.method==='POST'&&path==='/api/categories'){const b=await readBody(req);if(!String(b.name||'').trim())return json(res,400,{error:'Category name required'});const r=db.prepare('INSERT INTO categories(name) VALUES(?)').run(String(b.name).trim());return json(res,201,{id:Number(r.lastInsertRowid)});}
 if(req.method==='POST'&&path==='/api/purchases'){const b=await readBody(req);if(!Array.isArray(b.items)||!b.items.length) return json(res,400,{error:'Add at least one product'});let total=0;for(const i of b.items){if(!(Number(i.qty)>0))throw new Error('Purchase quantity must be greater than zero');money(i.unit_cost);total+=Number(i.qty)*Number(i.unit_cost);}db.exec('BEGIN IMMEDIATE');try{const ref=`GRN-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${Date.now().toString().slice(-5)}`;const id=Number(db.prepare('INSERT INTO purchases(reference,total) VALUES(?,?)').run(ref,Math.round(total)).lastInsertRowid);for(const i of b.items){const p=db.prepare('SELECT id FROM products WHERE id=? AND active=1').get(Number(i.product_id));if(!p)throw new Error('Product not found');db.prepare('UPDATE products SET stock=stock+?,purchase_price=? WHERE id=?').run(Number(i.qty),money(i.unit_cost),p.id);db.prepare('INSERT INTO purchase_items(purchase_id,product_id,qty,unit_cost) VALUES(?,?,?,?)').run(id,p.id,Number(i.qty),money(i.unit_cost));db.prepare("INSERT INTO stock_movements(product_id,kind,qty,reference,note) VALUES(?,'purchase',?,?,?)").run(p.id,Number(i.qty),ref,b.note||'Stock received');}db.exec('COMMIT');return json(res,201,{id,reference:ref,total});}catch(e){db.exec('ROLLBACK');throw e;}}
 if(req.method==='POST'&&path==='/api/sales') {
  const b=await readBody(req);
  if(!Array.isArray(b.items)||!b.items.length) return json(res,400,{error:'Cart is empty'});
  if(!['cash','upi','card','mixed','credit'].includes(b.method)) throw new Error('Choose a valid payment method');
  const discount=money(b.discount||0);
  db.exec('BEGIN IMMEDIATE');
  try {
   const grouped=new Map();
   for(const row of b.items) {
    const id=Number(row.product_id), qty=Number(row.qty);
    if(!Number.isFinite(qty)||qty<=0) throw new Error('Quantity must be greater than zero');
    grouped.set(id,(grouped.get(id)||0)+qty);
   }
   const products=[];
   for(const [id,qty] of grouped) {
    const p=db.prepare('SELECT * FROM products WHERE id=? AND active=1').get(id);
    if(!p) throw new Error('A product in this bill is unavailable');
    if(!p.allow_negative&&qty>p.stock) throw new Error(p.name+': only '+p.stock+' '+p.unit+' in stock');
    products.push({p,qty,unit_price:p.selling_price,gst_bps:p.gst_bps});
   }
   const bill=calculateBill(products,discount);
   const {subtotal,total}=bill;
   const paid=money(b.paid??(b.method==='credit'?0:total));
   if(paid>total) throw new Error('Payment cannot exceed the bill total');
   if(b.method==='credit'&&paid===total&&total>0) throw new Error('Credit bills must have an outstanding balance');
   if(b.method!=='credit'&&paid===0&&total>0) throw new Error('Enter an amount received or choose credit');
   const due=total-paid, customerName=String(b.customer_name||'').trim()||null;
   let customerId=null;
   if(due) {
    if(!customerName) throw new Error('Enter a customer name for the outstanding balance');
    let customer=db.prepare('SELECT id FROM customers WHERE name=?').get(customerName);
    if(!customer) customer={id:Number(db.prepare('INSERT INTO customers(name) VALUES(?)').run(customerName).lastInsertRowid)};
    customerId=customer.id;
    db.prepare('UPDATE customers SET outstanding=outstanding+? WHERE id=?').run(due,customerId);
   }
   const invoice='INV-'+new Date().toISOString().slice(0,10).replaceAll('-','')+'-'+randomBytes(3).toString('hex').toUpperCase();
   const sr=db.prepare('INSERT INTO sales(invoice_no,customer_id,customer_name,subtotal,discount,total,paid,due,status,gst_amount) VALUES(?,?,?,?,?,?,?,?,?,?)').run(invoice,customerId,customerName,subtotal,discount,total,paid,due,due?'Due':'Paid',bill.gstAmount);
   const saleId=Number(sr.lastInsertRowid);
   for(const x of bill.lines) {
    db.prepare('INSERT INTO sale_items(sale_id,product_id,name,sku,qty,unit_price,line_total,gst_bps,mrp,gst_amount,discount_share,net_total) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(saleId,x.p.id,x.p.name,x.p.sku,x.qty,x.unit_price,x.line_total,x.gst_bps,x.p.mrp,x.gst_amount,x.discount_share,x.net_total);
    db.prepare('UPDATE products SET stock=stock-? WHERE id=?').run(x.qty,x.p.id);
    db.prepare("INSERT INTO stock_movements(product_id,kind,qty,reference,note) VALUES(?,'sale',?,?,?)").run(x.p.id,-x.qty,invoice,'Invoice '+invoice);
   }
   if(paid) db.prepare('INSERT INTO payments(sale_id,method,amount) VALUES(?,?,?)').run(saleId,b.method==='credit'?'cash':b.method,paid);
   db.exec('COMMIT');
   return json(res,201,{id:saleId,invoice_no:invoice,total,paid,due,gst_amount:bill.gstAmount});
  } catch(e) {db.exec('ROLLBACK');throw e;}
 }
 json(res,404,{error:'Not found'});
};
const server=http.createServer(async(req,res)=>{try{if(req.url.startsWith('/api/')){await routes(req,res);return;}if(req.method!=='GET'){res.writeHead(405);res.end();return;}const pathname=new URL(req.url,'http://localhost').pathname;const allowed={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/app.js':'app.js','/billing.mjs':'billing.mjs','/billing.css':'billing.css'};const filename=allowed[pathname];if(!filename){res.writeHead(404);res.end('Not found');return;}const file=join(root,filename);if(!existsSync(file)){res.writeHead(404);res.end('Not found');return;}const ext=file.split('.').pop();res.writeHead(200,{'content-type':ext==='css'?'text/css':(ext==='js'||ext==='mjs')?'text/javascript':'text/html; charset=utf-8'});res.end(readFileSync(file));}catch(e){json(res,400,{error:e.message||'Request failed'});}});
const port=Number(process.env.PORT)||4173;
if(process.env.KIRANA_NO_LISTEN!=='1')server.listen(port,'127.0.0.1',()=>console.log(`Kirana shop running at http://127.0.0.1:${port}`));
export { db, routes };
