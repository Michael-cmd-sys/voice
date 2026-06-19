#!/bin/bash
# Manual download script for VoiceBank-DEMAND dataset
# This script handles the ~350MB download with visible progress bars.

DEST="enhancement-lab/data/voicebank_demand"
mkdir -p "$DEST"
cd "$DEST"

download_and_extract() {
    local fname=$1
    local url=$2
    local marker="${fname}.extracted"

    if [ -f "$marker" ]; then
        echo ">> $fname already extracted. Skipping."
        return
    fi

    echo ">> Downloading $fname ..."
    curl -L -# -O "$url"
    
    echo ">> Extracting $fname ..."
    unzip -q "$fname"
    
    touch "$marker"
    rm "$fname"
    echo ">> Finished $fname"
}

download_and_extract "clean_testset_wav.zip" "https://datashare.ed.ac.uk/bitstream/handle/10283/2791/clean_testset_wav.zip"
download_and_extract "noisy_testset_wav.zip" "https://datashare.ed.ac.uk/bitstream/handle/10283/2791/noisy_testset_wav.zip"
download_and_extract "testset_txt.zip" "https://datashare.ed.ac.uk/bitstream/handle/10283/2791/testset_txt.zip"

echo ""
echo "All data ready in $DEST"
echo "You can now run the benchmark: uv run python scripts/run_voicebank_benchmark.py --limit 10"
