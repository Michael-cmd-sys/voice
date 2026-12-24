#!/usr/bin/env bash
# Build the xiph/rnnoise demo binary used as the Approach-B baseline.
set -euo pipefail
LAB_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
BUILD_DIR="$LAB_DIR/models/rnnoise"
if [ -x "$BUILD_DIR/examples/rnnoise_demo" ]; then
    echo "already built: $BUILD_DIR/examples/rnnoise_demo"
    exit 0
fi
git clone --depth 1 https://github.com/xiph/rnnoise "$BUILD_DIR"
cd "$BUILD_DIR"
./autogen.sh
./configure
make -j"$(nproc)"
echo "built: $BUILD_DIR/examples/rnnoise_demo"
