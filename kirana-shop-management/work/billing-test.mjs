import assert from 'node:assert/strict';
import { calculateBill } from '../billing.mjs';

const mixed=calculateBill([{unit_price:10000,qty:2,gst_bps:1800},{unit_price:5000,qty:1.5,gst_bps:500}],2750);
assert.equal(mixed.subtotal,27500);
assert.equal(mixed.total,24750);
assert.deepEqual(mixed.lines.map(x=>x.line_total),[20000,7500]);
assert.deepEqual(mixed.lines.map(x=>x.discount_share),[2000,750]);
assert.deepEqual(mixed.lines.map(x=>x.gst_amount),[2746,321]);
assert.equal(mixed.gstAmount,3067);
const pennies=calculateBill([{unit_price:1,qty:1,gst_bps:0},{unit_price:1,qty:1,gst_bps:0},{unit_price:1,qty:1,gst_bps:0}],2);
assert.deepEqual(pennies.lines.map(x=>x.discount_share),[1,1,0]);
assert.equal(pennies.gstAmount,0);
assert.equal(calculateBill([{unit_price:101,qty:1.5,gst_bps:null}]).lines[0].line_total,152);
assert.equal(calculateBill([{unit_price:101,qty:1,gst_bps:null}]).gstAmount,null);
assert.throws(()=>calculateBill([{unit_price:100,qty:1,gst_bps:1800}],101));
assert.throws(()=>calculateBill([{unit_price:100,qty:1,gst_bps:10001}]));
assert.throws(()=>calculateBill([{unit_price:100,qty:0,gst_bps:0}]));
console.log('PASS: line totals, fractional quantities, discount allocation, GST, rounding and unset rates');
