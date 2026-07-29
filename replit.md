# Landevo — Ghana Cryptographic Land Registry

A real estate platform for secure land ownership, title verification, and escrow transactions backed by Ghana's Lands Commission.

## Stack

- **Frontend**: React 19 + TypeScript + Vite + Three.js
- **Backend**: Django 6 + Django REST Framework + SQLite

## Running the app

The single workflow `Start application` runs `bash start.sh`, which:
1. Runs Django migrations (`python3 manage.py migrate`)
2. Starts Django REST API on **port 8080** (background)
3. Starts Vite dev server on **port 5000** (foreground, webview)

Vite proxies all `/api/*` requests to the Django backend.

## User roles

- `buyer` — searches and purchases property
- `agent` — lists and manages properties
- `officer` — Lands Commission reviewer
- `admin` — platform administrator

## Database

SQLite (`db.sqlite3`) — auto-created on first run. To seed demo data: `python3 seed.py`

## User preferences

