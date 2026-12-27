import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const dbFile=fileURLToPath(new URL('./phase1-test.sqlite',import.meta.url));
rmSync(dbFile,{force:true});
process.env.KIRANA_DB_PATH=dbFile;
process.env.KIRANA_NO_LISTEN='1';
const {db,routes}=await import('../server.mjs');
async function call(method,url,data){const req=new EventEmitter();req.method=method;req.url=url;const res={status:0,headers:{},writeHead(s,h){this.status=s;this.headers=h},end(body){this.body=body}};const task=routes(req,res);if(data!==undefined){req.emit('data',Buffer.from(JSON.stringify(data)));req.emit('end');}try{await task}catch(e){res.writeHead(400,{'content-type':'application/json'});res.end(JSON.stringify({error:e.message}))}return {status:res.status,body:JSON.parse(res.body||'null')}}
try{
 const start=(await call('GET','/api/bootstrap')).body;assert.ok(start.products.length>=7,'seed products loaded');
 const category=await call('POST','/api/categories',{name:'Smoke test'});assert.equal(category.status,201);
 const created=await call('POST','/api/products',{name:'Test flour',sku:'TEST-001',category_id:category.body.id,unit:'kg',purchase_price:3000,selling_price:5000,gst_bps:1800,mrp:6500,stock:10,low_stock:2});assert.equal(created.status,200);
 let p=(await call('GET','/api/products?q=TEST-001')).body[0];assert.equal(p.stock,10);
 const purchase=await call('POST','/api/purchases',{items:[{product_id:created.body.id,qty:5,unit_cost:3200}],note:'smoke'});assert.equal(purchase.status,201);p=(await call('GET','/api/products?q=TEST-001')).body[0];assert.equal(p.stock,15);assert.equal(p.purchase_price,3200);
 const sale=await call('POST','/api/sales',{items:[{product_id:p.id,qty:2}],discount:500,method:'mixed',paid:5000,customer_name:'Test Khata'});assert.equal(sale.status,201);assert.equal(sale.body.total,9500);assert.equal(sale.body.due,4500);p=(await call('GET','/api/products?q=TEST-001')).body[0];assert.equal(p.stock,13);
 const customer=db.prepare('SELECT outstanding FROM customers WHERE name=?').get('Test Khata');assert.equal(customer.outstanding,4500);assert.equal(db.prepare('SELECT count(*) n FROM payments WHERE sale_id=?').get(sale.body.id).n,1);
 const invoice=(await call('GET',`/api/sales/${sale.body.id}`)).body;assert.equal(invoice.gst_amount,1449);assert.equal(invoice.items[0].gst_bps,1800);assert.equal(invoice.items[0].mrp,6500);assert.equal(invoice.items[0].line_total,10000);assert.equal(invoice.items[0].discount_share,500);assert.equal(invoice.items[0].net_total,9500);
 const saleRows=db.prepare('SELECT count(*) n FROM sales').get().n;const over=await call('POST','/api/sales',{items:[{product_id:p.id,qty:14}],method:'cash',paid:70000});assert.equal(over.status,400);assert.equal(db.prepare('SELECT count(*) n FROM sales').get().n,saleRows);assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(p.id).stock,13);
 const duplicate=await call('POST','/api/sales',{items:[{product_id:p.id,qty:8},{product_id:p.id,qty:8}],method:'cash',paid:80000});assert.equal(duplicate.status,400);assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(p.id).stock,13);
 const full=await call('POST','/api/sales',{items:[{product_id:p.id,qty:1}],method:'upi',paid:5000});assert.equal(full.status,201);assert.notEqual(full.body.invoice_no,sale.body.invoice_no);assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(p.id).stock,12);
 const movements=(await call('GET',`/api/products/${p.id}/movements`)).body;assert.equal(movements.length,4);assert.deepEqual(movements.map(x=>x.kind).sort(),['opening','purchase','sale','sale']);
 await call('POST','/api/products',{id:p.id,name:p.name,sku:p.sku,barcode:p.barcode,category_id:p.category_id,unit:p.unit,purchase_price:p.purchase_price,selling_price:p.selling_price,stock:20,low_stock:p.low_stock});assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(p.id).stock,20);assert.equal(db.prepare("SELECT count(*) n FROM stock_movements WHERE product_id=? AND kind='adjustment'").get(p.id).n,1);
 await call('POST','/api/products',{id:p.id,name:p.name,sku:p.sku,unit:p.unit,purchase_price:p.purchase_price,selling_price:6000,gst_bps:500,mrp:7000,stock:20,low_stock:p.low_stock});const saved=(await call('GET',`/api/sales/${sale.body.id}`)).body.items[0];assert.equal(saved.unit_price,5000);assert.equal(saved.gst_bps,1800);assert.equal(saved.mrp,6500);
 await call('DELETE',`/api/products/${p.id}`);assert.equal((await call('GET','/api/products?q=TEST-001')).body.length,0);
 console.log('PASS: bootstrap and category creation');console.log('PASS: product creation and stock receiving');console.log('PASS: atomic partial-credit sale, payment, customer outstanding and stock movement');console.log('PASS: oversell rejection rolls back bill and stock');console.log('PASS: paid UPI sale, unique invoices and stock history');console.log('PASS: stock adjustment history and product archive');
}finally{db.close();rmSync(dbFile,{force:true});rmSync(dbFile+'-shm',{force:true});rmSync(dbFile+'-wal',{force:true});}
