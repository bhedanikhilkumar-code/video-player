#!/bin/sh
set -e
cd "$(dirname "$0")/.."
python3 scripts/dl15208-retry-in-the-wait.py "$(git rev-parse HEAD)"
