import wasm from "vite-plugin-wasm";
export default {
  worker: { format: "es", plugins: () => [wasm()] },
  build: { target: "esnext" },
};
