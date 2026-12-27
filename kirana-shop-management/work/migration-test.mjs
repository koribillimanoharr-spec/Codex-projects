import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const path=fileURLToPath(new URL('./legacy-billing-test.sqlite',import.meta.url));
rmSync(path,{force:true});
const old=new DatabaseSync(path);
old.exec(`CREATE TABLE products(id INTEGER PRIMARY KEY, name TEXT NOT NULL, sku TEXT UNIQUE NOT NULL, barcode TEXT UNIQUE, category_id INTEGER, unit TEXT NOT NULL DEFAULT 'pcs', purchase_price INTEGER NOT NULL DEFAULT 0, selling_price INTEGER NOT NULL DEFAULT 0, stock REAL NOT NULL DEFAULT 0, low_stock REAL NOT NULL DEFAULT 5, expiry_date TEXT, allow_negative INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE sales(id INTEGER PRIMARY KEY, invoice_no TEXT UNIQUE NOT NULL, customer_id INTEGER, customer_name TEXT, subtotal INTEGER NOT NULL, discount INTEGER NOT NULL, total INTEGER NOT NULL, paid INTEGER NOT NULL, due INTEGER NOT NULL, status TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE sale_items(id INTEGER PRIMARY KEY, sale_id INTEGER NOT NULL, product_id INTEGER NOT NULL, name TEXT NOT NULL, sku TEXT NOT NULL, qty REAL NOT NULL, unit_price INTEGER NOT NULL, line_total INTEGER NOT NULL);
INSERT INTO products(id,name,sku,selling_price,stock) VALUES(1,'Legacy rice','OLD',10000,4);
INSERT INTO sales(id,invoice_no,subtotal,discount,total,paid,due,status) VALUES(1,'OLD-1',10000,0,10000,10000,0,'Paid');
INSERT INTO sale_items(id,sale_id,product_id,name,sku,qty,unit_price,line_total) VALUES(1,1,1,'Legacy rice','OLD',1,10000,10000);`);
old.close();
process.env.KIRANA_DB_PATH=path;
process.env.KIRANA_NO_LISTEN='1';
const {db}=await import('../server.mjs');
try {
  const product=db.prepare('SELECT * FROM products WHERE id=1').get();
  const item=db.prepare('SELECT * FROM sale_items WHERE id=1').get();
  assert.equal(product.stock,4);
  assert.equal(product.gst_bps,null);
  assert.equal(product.mrp,null);
  assert.equal(item.line_total,10000);
  assert.equal(item.gst_amount,null);
  assert.equal(db.prepare('SELECT total FROM sales WHERE id=1').get().total,10000);
  console.log('PASS: legacy database migration preserves stock and historical invoices');
} finally {db.close();rmSync(path,{force:true});}
