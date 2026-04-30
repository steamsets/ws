export {};

// Tiny interactive WebSocket client.
//
//   bun src/client.ts <url>
//   bun src/client.ts wss://example.com/ws
//
// Once connected, type messages and hit enter:
//   plain text    → sent as-is
//   {"type":...}  → sent as JSON (e.g. {"type":"ping"})
//   /quit         → close and exit

const url = process.argv[2];
if (!url) {
  console.error("usage: bun src/client.ts <ws-url>");
  process.exit(1);
}

const ws = new WebSocket(url);

ws.addEventListener("open", () => {
  console.log(`[connected] ${url}`);
  console.log("type a message and press enter — '/quit' to exit");
});

ws.addEventListener("message", (ev) => {
  const data = typeof ev.data === "string" ? ev.data : "(binary)";
  try {
    console.log("←", JSON.parse(data));
  } catch {
    console.log("←", data);
  }
});

ws.addEventListener("close", (ev) => {
  console.log(`[closed] code=${ev.code} reason=${ev.reason || "(none)"}`);
  process.exit(0);
});

ws.addEventListener("error", (ev) => {
  console.error("[error]", ev);
});

for await (const line of console) {
  if (line === "/quit") {
    ws.close();
    break;
  }
  if (ws.readyState !== WebSocket.OPEN) {
    console.error("[not connected]");
    continue;
  }
  ws.send(line);
}
