#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
echo "Serving Sony WF-1000XM5 Controller at http://localhost:8765"
exec python3 -m http.server 8765 --directory "$DIR"
