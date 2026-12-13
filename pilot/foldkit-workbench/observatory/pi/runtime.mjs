import { readFile, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { extension, providerId, routeId } from "./extension.mjs";
import { tools } from "./actions.mjs";

const root = process.env.TRIAL_PI_ROOT;
if (!root || !process.env.TRIAL_DIR) throw Error("Use run.mjs");
const manifest = JSON.parse(await readFile(join(root, "package.json")));
if (manifest.name !== "@earendil-works/pi-coding-agent" || manifest.version !== "1.8.0") throw Error("Pi 1.8.0 required");
const sdk = await import(join(root, manifest.main));
const { createAssistantMessageEventStream } = await import(join(root, "node_modules/@earendil-works/pi-ai/dist/index.js"));
const { Type } = await import(join(root, "node_modules/typebox/build/index.mjs"));
const ai = { Type, createAssistantMessageEventStream };

export async function openSession(options) {
  const cwd = await mkdtemp(join(process.env.TRIAL_DIR, "session-"));
  let session;
  let closing;
  const close = () => closing ??= (async () => {
    try {
      await session?.abort();
    } finally {
      session?.dispose();
      await rm(cwd, { recursive: true, force: true });
    }
  })();
  try {
    const { factory, metrics } = extension({ ai, deadline: AbortSignal.timeout(180000), ...options });
    const settingsManager = sdk.SettingsManager.inMemory({ retry: { enabled: false }, compaction: { enabled: false } });
    const services = await sdk.createAgentSessionServices({
      cwd, agentDir: cwd, settingsManager,
      resourceLoaderOptions: {
        extensionFactories: [factory], noExtensions: true, noSkills: true, noPromptTemplates: true,
        noThemes: true, noContextFiles: true, systemPrompt: "Synthetic trial only.",
      },
    });
    const loaded = services.resourceLoader.getExtensions();
    if (services.diagnostics.length || loaded.errors.length || loaded.extensions.length !== 1) throw Error("Extension setup failed");
    const model = services.modelRuntime.getModel(providerId, routeId);
    if (!model) throw Error("Route unavailable");
    const allowed = options.trial ? tools : [];
    const created = await sdk.createAgentSessionFromServices({
      services, model, scopedModels: [{ model }], sessionManager: sdk.SessionManager.inMemory(cwd),
      thinkingLevel: "off", tools: allowed,
    });
    session = created.session;
    await session.bindExtensions({});
    if (created.modelFallbackMessage || session.model?.provider !== providerId ||
        JSON.stringify(session.getActiveToolNames().sort()) !== JSON.stringify([...allowed].sort())) throw Error("Isolation failed");
    return { metrics, close, abort: () => session.abort(), async prompt(text) {
      if (closing) throw Error("Session closed");
      await session.prompt(text);
      const last = session.messages.at(-1);
      if (last?.role !== "assistant" || last.provider !== providerId || last.model !== routeId ||
          last.stopReason !== "stop" || last.content.length !== 1 || last.content[0].type !== "text")
        throw Error(last?.errorMessage || "Incomplete Pi turn");
      return last.content[0].text;
    } };
  } catch (error) { await close(); throw error; }
}
