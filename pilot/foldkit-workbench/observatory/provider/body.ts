// Graph streams conversation snapshots. Repeated snapshots replace earlier
// text and empty progress frames carry no assertion about model tokens.
export async function readPayload(response: Response, onSnapshot?: (raw: unknown) => void) {
  const stream = !!onSnapshot;
  if (stream && response.headers.get("content-type")?.split(";")[0] !== "text/event-stream")
    throw Error("Expected SSE");
  const reader = response.body?.getReader();
  if (!reader) throw Error("Missing body");
  const decoder = new TextDecoder();
  let bytes = 0,
    buffer = "",
    latest: unknown,
    firstEventMs: number | null = null;
  const start = performance.now();
  function dispatch(block: string) {
    const data = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).replace(/^ /, ""))
      .join("\n");
    if (!data) return;
    latest = JSON.parse(data);
    onSnapshot?.(latest);
    firstEventMs ??= Number((performance.now() - start).toFixed(2));
  }
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (value) {
        bytes += value.byteLength;
        if (bytes > 4 * 1024 * 1024) throw Error("Response size limit");
      }
      buffer += decoder.decode(value, { stream: !done });
      if (stream) {
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() ?? "";
        for (const block of blocks) dispatch(block);
      }
      if (done) break;
    }
    if (stream && buffer.trim()) throw Error("Incomplete SSE frame");
    return { raw: stream ? latest : JSON.parse(buffer), bytes, firstEventMs };
  } catch (e) {
    await reader.cancel();
    throw e;
  } finally {
    reader.releaseLock();
  }
}
