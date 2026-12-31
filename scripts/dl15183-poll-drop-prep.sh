#!/bin/sh
set -e
cd "$(dirname "$0")/.."
python3 scripts/dl15183-poll-drop.py "$(git rev-parse HEAD)"
