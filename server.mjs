import { createServer } from "node:http";
import { parse } from "node:url";
import next from "next";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";

const isProd =
  process.env.NODE_ENV === "production" || process.argv.includes("--production");
if (isProd) {
  process.env.NODE_ENV = "production";
}

const hostname = process.env.HOSTNAME ?? "localhost";
const port = Number.parseInt(process.env.PORT ?? "3000", 10);

// Turbopack on Windows can panic creating junctions into node_modules (e.g. bcryptjs).
// Use webpack for local/custom-server development.
const app = next({
  dev: !isProd,
  hostname,
  port,
  turbopack: false,
  webpack: true,
});
const handle = app.getRequestHandler();

await app.prepare();

/** @type {import('socket.io').Server} */
const io = new Server(undefined, {
  cors: { origin: true, credentials: true },
});

globalThis.__wa_io = io;

io.use((socket, nextFn) => {
  try {
    const header = socket.handshake.headers?.authorization;
    const bearer =
      typeof header === "string"
        ? header.replace(/^\s*bearer\s+/i, "").trim()
        : "";
    const token = socket.handshake.auth?.token ?? bearer;
    if (!token || typeof token !== "string") {
      return nextFn(new Error("Unauthorized"));
    }
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return nextFn(new Error("JWT_SECRET is not configured"));
    }
    const decoded = jwt.verify(token, secret);
    const id = decoded?.id;
    const tokenHash = decoded?.token_hash;
    if (id == null || !tokenHash) {
      return nextFn(new Error("Unauthorized"));
    }
    socket.data.userId = id;
    nextFn();
  } catch {
    nextFn(new Error("Unauthorized"));
  }
});

io.on("connection", (socket) => {
  socket.on("wa:subscribe", (payload) => {
    const accountId = payload?.accountId;
    if (typeof accountId === "string" && accountId.length > 0) {
      socket.join(`account:${accountId}`);
    }
  });
});

const httpServer = createServer((req, res) => {
  const parsedUrl = parse(req.url ?? "", true);
  void handle(req, res, parsedUrl);
});

io.attach(httpServer);

httpServer.listen(port, () => {
  console.log(
    `> Ready on http://${hostname}:${port} (${isProd ? "production" : "development"})`,
  );
});