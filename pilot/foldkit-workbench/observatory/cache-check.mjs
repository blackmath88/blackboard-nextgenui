import assert from "node:assert/strict";
import { sessionCache } from "./cache.mjs";
const cache = sessionCache(true);
try {
  await cache.save("synthetic cache probe");
  assert.equal(await cache.load(), "synthetic cache probe");
  console.log("Synthetic Keychain write/read passed");
} finally {
  await cache.clear();
}
assert.equal(await cache.load(), undefined);
console.log("Synthetic cache cleared");
