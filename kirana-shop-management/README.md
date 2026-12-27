# Kirana Shop Management System

A local web POS and inventory desk for a small Kirana shop. The app stores data in SQLite and supports bills, stock receiving, invoice printing and customer credit balances.

## Quick start

Install Node.js 22.13 or newer, then run from this folder:

```sh
npm start
```

Open http://127.0.0.1:4173 in a browser. No package installation is required. Run `npm test` for the isolated Phase 1 smoke checks. This is a local application; GitHub Pages cannot run its Node server or SQLite database.

## Convert to Expo

Copy the complete contents of [an-expo.md](./an-expo.md) into your AI IDE with this folder open. The handoff asks for a native Expo app in `mobile/`, preservation of the web app, transactional stock and credit calculations, and a commercial handoff checklist.

## License

Released under the [MIT License](./LICENSE), which permits commercial use and modification subject to its terms. Demo shop data is included on first run; replace it before real use.

## Phase 1 status: Core billing and inventory

### Billing table and GST

The cart shows Product, GST, Qty, Single Product Price, Full Products Price and MRP. Edit a product in Inventory to set its GST percentage and MRP per unit. Existing databases are migrated without inventing values for missing fields. Unconfigured values appear as “Not set”. New demo databases contain illustrative rates and prices that must be replaced with the shop’s actual values.

Selling prices are treated as GST inclusive. Each line is rounded to the nearest paisa, discounts are allocated proportionally across lines, and the GST component is calculated from each discounted inclusive amount. Checkout saves the rate, MRP and amounts on the invoice so later product edits do not change past bills. The app does not determine applicable tax rates or configure GST registration details.

Implemented in this phase:

- Point of sale with search by product name, SKU, and barcode; category filters; cart quantity controls; and discounts.
- Cash, UPI, and card payments, partial payments, and customer credit balances.
- Unique invoice numbers and printable A4 and 80 mm thermal receipts.
- Product and category creation, product editing and archiving, stock levels, low stock alerts, and expiry dates.
- Stock receiving, stock movement history, and oversell prevention with a per-product override.
- SQLite transactions covering the sale, items, stock updates, payment, and customer outstanding balance.
- Recent transaction history and daily sales and inventory counters.

## Run locally

Requires Node.js 22.5 or newer with `node:sqlite` support. Start the app with:

```powershell
node server.mjs
```

Then open http://127.0.0.1:4173. The SQLite database is created at `data/kirana.sqlite` on first run and is kept between restarts. Sample products are inserted only when the product table is empty.

## Phase tracking

- **Phase 1:** Implemented. Workflow smoke checks pass for products, receiving stock, partial credit sales, outstanding balances, oversell rollback, invoice uniqueness, and stock movement history.
- **Phase 2:** Pending approval. Customer registration, purchase history, payment collection, customer ledger, and printable customer statements.
- **Phase 3:** Pending. Supplier records, purchase invoices, supplier payment balances, and purchase history. Phase 1 includes basic stock receiving.
- **Phase 4:** Pending. Expenses and financial management.
- **Phase 5:** Pending. Dashboard and reports.
- **Phase 6:** Pending. Roles, shop profile, GST, backup and restore, themes, mobile refinements, and broader security and performance work.

## Current boundaries

- UPI and card are recorded as payment methods; no payment gateway is connected.
- Partial payments are recorded as one collected amount plus a remaining customer balance. Multiple tender splits on a single bill are not included.
- Customer accounts are created from credit bills in Phase 1. Dedicated customer management and balance collection belong to Phase 2.
- GST configuration and tax calculation are not enabled yet.
