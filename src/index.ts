import type { ServerWebSocket } from "bun";

type ClientData = {
  id: string;
  rooms: Set<string>;
};

type Inbound =
  | { type: "ping" }
  | { type: "echo"; data: unknown }
  | { type: "join"; room: string }
  | { type: "leave"; room: string }
  | { type: "broadcast"; room: string; data: unknown };

type Outbound =
  | { type: "welcome"; id: string }
  | { type: "pong"; ts: number }
  | { type: "echo"; data: unknown }
  | { type: "joined"; room: string }
  | { type: "left"; room: string }
  | { type: "message"; room: string; from: string; data: unknown }
  | { type: "error"; message: string };

const PORT = Number(process.env.PORT ?? 8080);

const send = (ws: ServerWebSocket<ClientData>, msg: Outbound) => {
  ws.send(JSON.stringify(msg));
};

const server = Bun.serve<ClientData, never>({
  port: PORT,
  fetch(req, server) {
    const url = new URL(req.url);

    if (url.pathname === "/health") {
      return new Response("ok", { status: 200 });
    }

    if (url.pathname === "/ws") {
      const id = crypto.randomUUID();
      const upgraded = server.upgrade(req, {
        data: { id, rooms: new Set<string>() },
      });
      if (upgraded) return undefined;
      return new Response("upgrade failed", { status: 400 });
    }

    return new Response("steamsets/ws", { status: 200 });
  },
  websocket: {
    open(ws) {
      console.log(`[open] ${ws.data.id}`);
      send(ws, { type: "welcome", id: ws.data.id });
    },
    message(ws, raw) {
      let msg: Inbound;
      try {
        msg = JSON.parse(typeof raw === "string" ? raw : raw.toString());
      } catch {
        send(ws, { type: "error", message: "invalid json" });
        return;
      }

      switch (msg.type) {
        case "ping":
          send(ws, { type: "pong", ts: Date.now() });
          return;
        case "echo":
          send(ws, { type: "echo", data: msg.data });
          return;
        case "join":
          ws.subscribe(msg.room);
          ws.data.rooms.add(msg.room);
          send(ws, { type: "joined", room: msg.room });
          return;
        case "leave":
          ws.unsubscribe(msg.room);
          ws.data.rooms.delete(msg.room);
          send(ws, { type: "left", room: msg.room });
          return;
        case "broadcast":
          if (!ws.data.rooms.has(msg.room)) {
            send(ws, { type: "error", message: `not joined to ${msg.room}` });
            return;
          }
          server.publish(
            msg.room,
            JSON.stringify({
              type: "message",
              room: msg.room,
              from: ws.data.id,
              data: msg.data,
            } satisfies Outbound),
          );
          return;
        default:
          send(ws, { type: "error", message: "unknown message type" });
      }
    },
    close(ws, code, reason) {
      console.log(`[close] ${ws.data.id} code=${code} reason=${reason}`);
    },
  },
});

console.log(`steamsets/ws listening on http://localhost:${server.port}`);
console.log(`  ws://localhost:${server.port}/ws`);
