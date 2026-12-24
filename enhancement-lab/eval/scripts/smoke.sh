#!/usr/bin/env bash
# Full-stack smoke test: build, unit tests, tiny matrix run.
set -euo pipefail
LAB="$(cd "$(dirname "$0")/../.." && pwd)"
echo "== rust tests =="
(cd "$LAB/core" && cargo test)
echo "== rust release build =="
(cd "$LAB/core" && cargo build --release)
echo "== python tests =="
(cd "$LAB/eval" && uv sync --extra dev --quiet && uv run pytest -q)
echo "== smoke matrix =="
(cd "$LAB/eval" && uv run python scripts/run_smoke_matrix.py)
