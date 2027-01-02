#!/usr/bin/env bash
# Bir kez çalışır: kitaplıkları ve Chromium'u kurar.
set -e
cd "$(dirname "$0")"
npm ci --omit=dev --no-audit --no-fund
npx playwright-core install --with-deps chromium
