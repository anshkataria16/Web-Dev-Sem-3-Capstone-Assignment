import "dotenv/config";
import express from "express";
import http from "http";
import cors from "cors";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { connectDB } from "./config/db.js";
import User from "./models/User.js";
import Board from "./models/Board.js";
import Stroke from "./models/Stroke.js";
import authRoutes from "./routes/authRoutes.js";
import boardRoutes from "./routes/boardRoutes.js";

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.CLIENT_URL || "http://localhost:5173", methods: ["GET", "POST"] }
});

app.set("io", io);
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json());

app.get("/", (_req, res) => res.json({ message: "LiveBoard API is running." }));
app.use("/api/auth", authRoutes);
app.use("/api/boards", boardRoutes);

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Authentication required"));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("_id name");
    if (!user) return next(new Error("User not found"));
    socket.user = user;
    next();
  } catch {
    next(new Error("Invalid socket token"));
  }
});

io.on("connection", socket => {
  socket.on("room:join", async ({ roomCode } = {}, callback = () => {}) => {
    try {
      const code = String(roomCode || "").trim().toUpperCase();
      const board = await Board.findOne({ roomCode: code });
      if (!board) return callback({ ok: false, message: "Board not found." });
      const isMember = board.owner.toString() === socket.user._id.toString() ||
        board.participants.some(id => id.toString() === socket.user._id.toString());
      if (!isMember) return callback({ ok: false, message: "You are not a member of this board." });

      socket.join(board._id.toString());
      socket.join(socket.user._id.toString());
      const online = await io.in(board._id.toString()).fetchSockets();
      const unique = new Map();
      online.forEach(s => unique.set(s.user._id.toString(), { id: s.user._id.toString(), name: s.user.name }));
      io.to(board._id.toString()).emit("participants:online", [...unique.values()]);
      callback({ ok: true, boardId: board._id.toString() });
    } catch {
      callback({ ok: false, message: "Could not join room." });
    }
  });

  socket.on("stroke:draw", async (data, callback = () => {}) => {
    try {
      const { roomCode, points, color, brushSize } = data || {};
      if (!Array.isArray(points) || points.length < 1 || points.length > 5000) {
        return callback({ ok: false, message: "Invalid drawing points." });
      }
      const board = await Board.findOne({ roomCode: String(roomCode || "").toUpperCase() });
      if (!board) return callback({ ok: false, message: "Board not found." });
      const isMember = board.owner.toString() === socket.user._id.toString() ||
        board.participants.some(id => id.toString() === socket.user._id.toString());
      if (!isMember || !socket.rooms.has(board._id.toString())) {
        return callback({ ok: false, message: "Join this board first." });
      }
      const safePoints = points.map(p => ({ x: Number(p.x), y: Number(p.y) }));
      if (safePoints.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
        return callback({ ok: false, message: "Invalid coordinates." });
      }
      const stroke = await Stroke.create({
        board: board._id,
        user: socket.user._id,
        points: safePoints,
        color: /^#[0-9A-Fa-f]{6}$/.test(color) ? color : "#111827",
        brushSize: Math.min(30, Math.max(1, Number(brushSize) || 4))
      });
      const payload = {
        id: stroke._id.toString(),
        user: { id: socket.user._id.toString(), name: socket.user.name },
        points: stroke.points,
        color: stroke.color,
        brushSize: stroke.brushSize
      };
      io.to(board._id.toString()).emit("stroke:new", payload);
      callback({ ok: true });
    } catch {
      callback({ ok: false, message: "Could not save stroke." });
    }
  });

  socket.on("disconnect", async () => {
    for (const room of socket.rooms) {
      if (room === socket.id) continue;
      const sockets = await io.in(room).fetchSockets().catch(() => []);
      const unique = new Map();
      sockets.forEach(s => unique.set(s.user._id.toString(), { id: s.user._id.toString(), name: s.user.name }));
      io.to(room).emit("participants:online", [...unique.values()]);
    }
  });
});

const PORT = process.env.PORT || 5000;
connectDB().then(() => server.listen(PORT, () => console.log(`LiveBoard server running on port ${PORT}`)))
  .catch(error => { console.error("Database connection failed:", error.message); process.exit(1); });
