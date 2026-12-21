/**
 * Apprendimy Docs collab — Yjs WebSocket room on Neon Functions.
 *
 * Deploy via neon.ts `functions.docs-collab`.
 * Client: NEXT_PUBLIC_DOCS_COLLAB_URL = function wss origin.
 */
import { upgradeWebSocket } from "@neon/functions";
import * as Y from "yjs";
import * as syncProtocol from "y-protocols/sync";
import * as awarenessProtocol from "y-protocols/awareness";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";
import { jwtVerify } from "jose";

const rooms = new Map();

function getRoom(name) {
  let room = rooms.get(name);
  if (!room) {
    const doc = new Y.Doc();
    const awareness = new awarenessProtocol.Awareness(doc);
    room = { doc, awareness, clients: new Set() };
    rooms.set(name, room);
  }
  return room;
}

function secretKey() {
  const raw =
    process.env.AUTH_SECRET ||
    process.env.APP_ENCRYPTION_KEY ||
    "";
  if (raw.length < 16) {
    throw new Error("AUTH_SECRET is missing or shorter than 16 characters");
  }
  return new TextEncoder().encode(raw);
}

async function verifyToken(token, key) {
  const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
  return payload;
}

function broadcast(room, sender, data, excludeSender = true) {
  for (const client of room.clients) {
    if (excludeSender && client === sender) continue;
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  }
}

const handler = {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
      return new Response(
        "Apprendimy Docs collab — connect via WebSocket with ?token=",
        { status: 200 }
      );
    }

    const token = url.searchParams.get("token") || "";
    if (!token) {
      return new Response("token required", { status: 401 });
    }

    let key;
    try {
      key = secretKey();
    } catch (e) {
      console.error("[docs-collab] config", e);
      return new Response("server misconfigured", { status: 500 });
    }

    let claims;
    try {
      claims = await verifyToken(token, key);
    } catch {
      return new Response("invalid token", { status: 401 });
    }

    if (!claims.docId || !claims.userId) {
      return new Response("invalid claims", { status: 401 });
    }

    const canEdit = claims.canEdit === true;
    const roomName = `doc:${claims.docId}`;
    const room = getRoom(roomName);
    const { socket, response } = upgradeWebSocket(request);

    socket.addEventListener("open", () => {
      room.clients.add(socket);
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, 0);
      syncProtocol.writeSyncStep1(encoder, room.doc);
      socket.send(encoding.toUint8Array(encoder));
      if (claims.name) {
        room.awareness.setLocalStateField("user", {
          name: claims.name,
          color: "#7dd3c0",
        });
      }
    });

    socket.addEventListener("message", (event) => {
      try {
        const data =
          event.data instanceof ArrayBuffer
            ? new Uint8Array(event.data)
            : event.data instanceof Uint8Array
              ? event.data
              : null;
        if (!data) return;

        const decoder = decoding.createDecoder(data);
        const messageType = decoding.readVarUint(decoder);

        if (messageType === 0) {
          const encoder = encoding.createEncoder();
          encoding.writeVarUint(encoder, 0);
          if (!canEdit) {
            // Viewers may request the current state, never change it.
            if (
              decoding.readVarUint(decoder) === syncProtocol.messageYjsSyncStep1
            ) {
              syncProtocol.readSyncStep1(decoder, encoder, room.doc);
              socket.send(encoding.toUint8Array(encoder));
            }
            return;
          }
          const syncMessageType = syncProtocol.readSyncMessage(
            decoder,
            encoder,
            room.doc,
            socket
          );
          if (encoding.length(encoder) > 1) {
            socket.send(encoding.toUint8Array(encoder));
          }
          if (syncMessageType === syncProtocol.messageYjsUpdate) {
            broadcast(room, socket, data);
          }
        } else if (messageType === 1) {
          awarenessProtocol.applyAwarenessUpdate(
            room.awareness,
            decoding.readVarUint8Array(decoder),
            socket
          );
          broadcast(room, socket, data);
        }
      } catch (e) {
        console.error("[docs-collab] message", e);
      }
    });

    const cleanup = () => {
      room.clients.delete(socket);
      if (room.clients.size === 0) {
        rooms.delete(roomName);
      }
    };
    socket.addEventListener("close", cleanup);
    socket.addEventListener("error", cleanup);

    const ping = setInterval(() => {
      if (socket.readyState === WebSocket.OPEN) {
        try {
          socket.send(JSON.stringify({ type: "ping" }));
        } catch {
          clearInterval(ping);
        }
      } else {
        clearInterval(ping);
      }
    }, 60_000);
    socket.addEventListener("close", () => clearInterval(ping));

    return response;
  },
};

export default handler;
