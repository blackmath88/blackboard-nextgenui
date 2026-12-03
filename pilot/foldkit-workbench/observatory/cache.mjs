import { mkdtemp, rmdir } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";

// Each login owns a distinct Keychain item. A new browser session always
// completes interactive account validation before it may load cached tokens.
export function sessionCache(enabled) {
  let persistence, dir;
  return {
    async save(value) {
      if (!enabled) return;
      if (!persistence) {
        if (process.platform !== "darwin") throw Error("macOS Keychain required");
        const { KeychainPersistence } = await import("@azure/msal-node-extensions");
        dir = await mkdtemp(join(tmpdir(), "blackboard-msal-"));
        persistence = await KeychainPersistence.create(
          join(dir, "mtime"),
          "Blackboard Copilot Observatory",
          randomUUID(),
        );
      }
      await persistence.save(value);
    },
    async load() {
      return persistence?.load();
    },
    async clear() {
      if (persistence) {
        await persistence.delete();
        persistence = undefined;
      }
      if (dir) {
        await rmdir(dir);
        dir = undefined;
      }
    },
  };
}
