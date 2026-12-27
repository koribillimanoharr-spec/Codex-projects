// Selling prices include GST. All monetary amounts are integer paise.
export function calculateBill(items, discount = 0) {
  if (!Number.isSafeInteger(discount) || discount < 0) throw new Error('Invalid discount');
  const lines = items.map(item => {
    if (!Number.isSafeInteger(item.unit_price) || item.unit_price < 0 || !Number.isFinite(item.qty) || item.qty <= 0) throw new Error('Invalid bill item');
    if (item.gst_bps != null && (!Number.isInteger(item.gst_bps) || item.gst_bps < 0 || item.gst_bps > 10000)) throw new Error('Invalid GST rate');
    const line_total = Math.round(item.unit_price * item.qty);
    if (!Number.isSafeInteger(line_total)) throw new Error('Bill amount is too large');
    return { ...item, line_total, discount_share: 0 };
  });
  const subtotal = lines.reduce((sum, line) => sum + line.line_total, 0);
  if (!Number.isSafeInteger(subtotal) || discount > subtotal) throw new Error('Discount cannot exceed subtotal');
  if (subtotal && discount) {
    const shares = lines.map((line, index) => {
      const numerator = BigInt(line.line_total) * BigInt(discount);
      return { index, amount: Number(numerator / BigInt(subtotal)), remainder: numerator % BigInt(subtotal) };
    });
    let remaining = discount - shares.reduce((sum, share) => sum + share.amount, 0);
    shares.sort((a, b) => a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1);
    for (const share of shares) {
      if (remaining > 0) { share.amount++; remaining--; }
      lines[share.index].discount_share = share.amount;
    }
  }
  let knownGst = 0;
  let incomplete = false;
  for (const line of lines) {
    line.net_total = line.line_total - line.discount_share;
    if (line.gst_bps == null) { line.gst_amount = null; incomplete = true; continue; }
    const denominator = BigInt(10000 + line.gst_bps);
    const numerator = BigInt(line.net_total) * BigInt(line.gst_bps);
    line.gst_amount = Number((numerator + denominator / 2n) / denominator);
    knownGst += line.gst_amount;
  }
  return { lines, subtotal, discount, total: subtotal - discount, gstAmount: incomplete ? null : knownGst, knownGst };
}
