// Graph streams conversation snapshots. Repeated snapshots replace earlier
// text and empty progress frames carry no assertion about model tokens.
export async function readPayload(response: Response, onSnapshot?: (raw: unknown, bytesRead: number) => void | Promise<void>) {
  const stream = !!onSnapshot;
  const mediaType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (mediaType !== (stream ? "text/event-stream" : "application/json")) {
    await response.body?.cancel();
    throw Error("Unexpected Graph media type");
  }
  const reader = response.body?.getReader();
  if (!reader) throw Error("Missing body");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0,
    buffer = "",
    latest: unknown,
    firstEventMs: number | null = null;
  const start = performance.now();
  let previousChunkEndedWithCR = false;
  async function dispatch(block: string) {
    const data = block
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).replace(/^ /, ""))
      .join("\n");
    if (!data) return;
    latest = JSON.parse(data);
    await onSnapshot?.(latest, bytes);
    firstEventMs ??= Number((performance.now() - start).toFixed(2));
  }
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (value) {
        bytes += value.byteLength;
        if (bytes > 4 * 1024 * 1024) throw Error("Response size limit");
      }
      let chunk = decoder.decode(value, { stream: !done });
      if (stream) {
        if (chunk.length > 0) {
          // A CR terminates the line immediately. Consume a following LF
          // even when the transport splits that pair between body reads.
          if (previousChunkEndedWithCR && chunk.startsWith("\n")) chunk = chunk.slice(1);
          previousChunkEndedWithCR = chunk.endsWith("\r");
          buffer += chunk.replace(/\r\n?/g, "\n");
        }
        const blocks = buffer.split("\n\n");
        buffer = blocks.pop() ?? "";
        for (const block of blocks) await dispatch(block);
      } else buffer += chunk;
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
