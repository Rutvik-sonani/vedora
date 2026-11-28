# VEDORA API

Public routes:

- `GET /api/v1/health` — service and database status. Does not include secrets.
- `GET /api/v1/config` — `{ features }`. The store, account, cart, checkout, and admin are part of this application. Online payment stays off until Razorpay is configured.

Admin routes require authentication. They are never public.

The corporate inquiry form remains `POST /api/inquiry` on the website.
