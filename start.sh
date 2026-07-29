#!/bin/bash
set -e

# Run Django migrations
python3 manage.py migrate --run-syncdb

# Seed demo data on first run (skips if users already exist)
python3 manage.py seed_demo

# Start Django backend on port 8080 in the background
python3 manage.py runserver 0.0.0.0:8080 &
DJANGO_PID=$!

# Start Vite frontend on port 5000
npm run dev

# If Vite exits, kill Django too
kill $DJANGO_PID 2>/dev/null || true
