#!/bin/sh
set -e
cd "$(dirname "$0")/.."
python3 scripts/dl15276-save-again-asks.py "$(git rev-parse HEAD)"
