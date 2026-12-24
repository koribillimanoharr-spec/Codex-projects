# Convert Kirana Shop Management to an Expo mobile app

Paste this entire file into your AI IDE. Give it access to the `kirana-shop-management/` folder in https://github.com/koribillimanoharr-spec/Codex-projects . If the source is unavailable, clone that repository and open `kirana-shop-management/` first. Work in a new `mobile/` directory and preserve the web app. Build working code, not a plan or a WebView wrapper.

## Goal and scope

Create a device compatible Android and iOS app using React Native, Expo and TypeScript. Port the existing Phase 1 POS and inventory workflows. The source of truth for current behavior is `server.mjs`, `app.js`, `index.html`, `style.css`, and `work/phase1-smoke.mjs`. Read them before editing. The web server uses Node HTTP and `node:sqlite`; browser DOM and Node APIs cannot run directly on a phone. Reimplement the domain logic in platform independent TypeScript and use a native SQLite adapter. Do not start the later customer, supplier, expense, reporting or roles phases. Credit balances needed by checkout are in scope.

## Setup

1. Create an Expo TypeScript project in `mobile/` using the current official Expo template. Use a supported Node LTS and the Expo SDK compatible package versions. Install native packages with `npx expo install`, including `expo-sqlite`, `expo-print`, and `expo-sharing` where needed. Use Expo Router or a simple typed navigation setup. Consult the current official Expo docs: https://docs.expo.dev/ and https://docs.expo.dev/versions/latest/sdk/sqlite/ .
2. Include `package.json` scripts for start, typecheck, lint and tests; an app config with a replaceable app name and package identifiers; and a README with exact commands for Android, iOS, Expo Go where supported, development builds, and release builds. Never commit credentials or signing keys. Explain which native features require a development build.
3. Organize screens, reusable components, domain types/calculations, database migrations and repositories, and tests separately. Use typed navigation and an accessible, responsive layout with clear loading, empty and error states. Support small screens, safe areas, large text and keyboard avoidance.

## Data and calculations

- Use `expo-sqlite` for a durable local database with versioned migrations. Define categories, products, customers, sales, sale items, payments, stock movements, purchases and purchase items. Preserve invoice snapshots of names, SKU and unit price. Add foreign keys and uniqueness constraints where applicable. Seed optional clearly marked demo data only in a fresh database; never overwrite shop data on restart.
- Represent money as integer paise. Represent quantities in an explicitly documented fixed precision integer scale (for example thousandths of a unit), including kg/L quantities. Reject invalid, negative, nonfinite, out of range or overprecision inputs. Round each line amount consistently to paise and sum those amounts; discount must be between zero and subtotal. Define and test the rounding rule.
- Compute totals from database prices at checkout. Combine duplicate product IDs before checking available stock. Prevent overselling unless that product explicitly allows negative stock. Use unique invoice numbers generated in the transaction, with a uniqueness constraint and a collision strategy. Prevent duplicate submissions with a durable checkout idempotency key.
- Execute each checkout in one SQLite transaction: validate stock and prices, save sale and item snapshots, record collected payment method and amount, deduct stock, add movements, and increase customer outstanding by exactly `total - paid`. Require a customer for any due amount. Roll back everything on any failure. Serialize writes and use the transaction object for every query inside the transaction. On native Expo SQLite, evaluate `withExclusiveTransactionAsync` and its connection settings against current documentation. Never rely on client display totals for persistence.
- Receive stock atomically with a receipt and movement records; store quantity and unit cost per receipt. Record opening stock and manual adjustments as movements. Archive products instead of deleting historical references. Derive or reconcile stock against movements. Keep expired and low stock indicators visible. Handle database lock errors without silently duplicating sales.
- Cash, UPI and card are recorded methods, not live payment processing. Allow a partial amount with any method or a full credit sale. Record the payment actually collected and the remaining due. Customer collection and statements belong to a later phase. If adding split tender, explicitly model each tender and validate its sum.

## Screens and behavior

- POS: fast search by name, SKU or barcode, category filters, add/remove items, edit fractional quantities, discount, totals, customer name for credit, payment method and amount, confirmation and receipt. Disable repeated submission while saving. Preserve the cart after a failed save.
- Inventory: add/edit/archive products, categories, SKU/barcode, unit, purchase and selling prices, stock, threshold and expiry, explicit negative stock policy, stock receiving with editable unit cost, and per-product movement history.
- Transactions: searchable invoice list and detail with paid/due status. Generate printable A4 and 80 mm thermal layouts from saved snapshots using Expo Print; offer sharing where supported. Document that actual printer behavior depends on device and print service. Use local shop details that can be configured without editing code.
- Keep daily sales and low stock counters updated from persisted data. Handle date boundaries consistently in the shop's local timezone. Support offline use; state clearly that local databases do not sync across devices.

## Commercial handoff

Make branding, currency display and shop details easy to customize. Provide a concise README section describing viable business models (paid app, paid setup/support, or a separately designed subscription service), operating costs and the work needed for store distribution. Do not claim the app earns money automatically. Do not implement real charges, subscriptions, remote sync or store submission without an explicit request and the appropriate platform setup. Explain that distribution and monetization require the developer to check current Apple/Google store rules, tax obligations and applicable licenses. Provide a release checklist for replacing demo data, testing on physical devices, backups and restore planning, and configuring EAS builds. Preserve the repository license and attribution.

## Verification and delivery

Write automated tests for integer totals and rounding, fractional stock, duplicate lines, insufficient stock, rollback on failure, idempotent checkout, full and partial payments, credit balance, stock receiving and adjustments, and invoice uniqueness. Use isolated temporary databases for integration tests. Run typecheck, lint and tests; fix failures. Exercise POS, inventory, receiving, history and receipt preview on Android/iOS where available. Report exactly what ran and any device or print limitations. Include setup commands and a short mapping of web features to mobile files. Finish Phase 1 only and summarize changes and pending phases.
