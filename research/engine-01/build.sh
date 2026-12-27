set -eu
rustc --target wasm32-unknown-unknown -O -C panic=abort kernel.rs -o kernel.wasm
npm exec -- vite build
