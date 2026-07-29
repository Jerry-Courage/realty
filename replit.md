# Landevo — Ghana Cryptographic Land Registry

A secure real estate platform for Ghana enabling verified land titles, escrow-protected transactions, and Lands Commission integration.

## Stack

- **Frontend**: React 19 + TypeScript + Vite (port 5000)
- **Backend**: Django 6 + Django REST Framework (port 8080)
- **Database**: SQLite (development)

## How to run

The `Start application` workflow handles everything:
1. Runs Django migrations (`python3 manage.py migrate --run-syncdb`)
2. Starts Django API server on port 8080 in the background
3. Starts Vite dev server on port 5000 (proxies `/api/*` → `http://127.0.0.1:8080`)

## Architecture

- `src/` — React frontend (App.tsx, types.ts, dashboard-refresh.css, buyer-theme.css)
- `api/` — Django app (models, views, serializers, urls)
- `realty_backend/` — Django project settings and URL routing
- `start.sh` — startup script that runs both servers
- `vite.config.ts` — Vite config; proxies `/api` to Django backend

## Secrets

- `SESSION_SECRET` — used as Django's `SECRET_KEY`

## User roles

- **Buyer** — browse and purchase properties
- **Agent/Seller** — list properties, manage escrow payouts
- **Lands Commission Officer** — verify deed submissions
- **Platform Admin** — full admin access

## User preferences
