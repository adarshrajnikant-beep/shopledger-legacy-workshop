# ShopLedger

## Stack

- Node.js application using CommonJS JavaScript.
- Express 4 with `body-parser` for the HTTP server and JSON request bodies.
- Browser UI is plain HTML, CSS, and JavaScript under `public/`.
- Application data is stored in `data/db.json` through `lib/store.js`.

## Module map

- `server.js`: configures Express, serves the UI, mounts API routers, and serves printable invoices.
- `routes/`: HTTP endpoints for products and coupons, orders, customers and settlements, and reports.
- `lib/`: business logic for inventory, orders, pricing, taxes, coupons, customer ledger, invoices, reports, dates, and JSON storage.
- `config.js`: port, shop details, tax slabs, inventory defaults, coupons, and admin key.
- `public/`: browser interface.
- `data/db.json`: products, orders, customers, settlements, and audit log.

## Commands

- `npm install`: install the declared dependencies.
- `npm start`: run `node server.js`.
- `npm test`: currently a placeholder that exits with an error; no test suite is configured.

## Change rules

- Write characterization tests before changing behaviour.
- Change only the module the ticket is about.
- Tests must never read from or write to `data/db.json`; use isolated test data.
- Add no dependencies.
