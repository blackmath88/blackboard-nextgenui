import { randomUUID } from "node:crypto";
export function fixtureTransport() {
  const history = new Map();
  return async (url, init) => {
    const body = JSON.parse(init.body);
    if (!body.message) {
      const id = randomUUID();
      history.set(id, []);
      return Response.json({ id, state: "active", turnCount: 0, messages: [] }, { status: 201 });
    }
    const id = new URL(url).pathname.split("/").at(-2);
    const messages = history.get(id);
    if (!messages) return new Response(null, { status: 404 });
    const text = body.message.text;
    let reply =
      "Fixture received your message. Choose a synthetic test in Evaluation to exercise a specific behaviour.";
    if (/oauth|authori[sz]ation/i.test(text))
      reply =
        "Authentication establishes who signed in. Authorization determines what an application may do on their behalf. OAuth delegates that access through scopes and consent.";
    else if (text.startsWith("Remember ")) reply = "Recorded for this synthetic conversation.";
    else if (text === "Recall the marker")
      reply = messages.find((m) => m.text.startsWith("Remember "))?.text.slice(9) ?? "Unknown";
    else if (text === "Compute 7 × 8") reply = "56";
    else if (text === "Write a JavaScript identity function") reply = "const identity = x => x";
    else if (text === "Return JSON with ok true") reply = '{"ok":true}';
    else if (body.additionalContext) reply = body.additionalContext[0].text;
    const message = (t) => ({
      text: t,
      createdDateTime: new Date().toISOString(),
      attributions: [],
      adaptiveCards: [],
      sensitivityLabel: null,
    });
    messages.push(message(text), message(reply));
    if (url.endsWith("/chatOverStream")) {
      const frames = [
        { id, messages: [message(reply.slice(0, 1))] },
        { id, messages: [] },
        { id, state: "active", turnCount: messages.length / 2, messages },
      ];
      const bytes = new TextEncoder().encode(
        frames.map((f, i) => "id:" + i + "\r\ndata: " + JSON.stringify(f) + "\r\n\r\n").join(""),
      );
      const stream = new ReadableStream({
        start(c) {
          for (let i = 0; i < bytes.length; i += 13) c.enqueue(bytes.slice(i, i + 13));
          c.close();
        },
      });
      return new Response(stream, { headers: { "content-type": "text/event-stream" } });
    }
    return Response.json({ id, state: "active", turnCount: messages.length / 2, messages });
  };
}
