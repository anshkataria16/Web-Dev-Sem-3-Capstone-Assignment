import express from "express";
import crypto from "crypto";
import Board from "../models/Board.js";
import Stroke from "../models/Stroke.js";
import User from "../models/User.js";
import { verifyToken } from "../middleware/auth.js";

const router = express.Router();
router.use(verifyToken);

function makeRoomCode() {
  return crypto.randomBytes(3).toString("hex").toUpperCase();
}

async function getBoardForUser(roomCode, userId) {
  const board = await Board.findOne({ roomCode }).populate("owner", "name email").populate("participants", "name email");
  if (!board) return { error: "Board not found.", status: 404 };
  const isOwner = board.owner._id.toString() === userId;
  const isParticipant = board.participants.some(p => p._id.toString() === userId);
  if (!isOwner && !isParticipant) return { error: "You are not a member of this board.", status: 403 };
  return { board, isOwner };
}

router.get("/mine", async (req, res) => {
  const boards = await Board.find({
    $or: [{ owner: req.user.id }, { participants: req.user.id }]
  }).populate("owner", "name").sort({ updatedAt: -1 });
  res.json({ boards });
});

router.post("/", async (req, res) => {
  try {
    let roomCode;
    do { roomCode = makeRoomCode(); } while (await Board.exists({ roomCode }));
    const board = await Board.create({
      roomCode,
      name: req.body.name?.trim() || "My whiteboard",
      owner: req.user.id,
      participants: [req.user.id]
    });
    res.status(201).json({ board });
  } catch (error) {
    res.status(500).json({ message: "Could not create board.", error: error.message });
  }
});

router.post("/join", async (req, res) => {
  const roomCode = String(req.body.roomCode || "").trim().toUpperCase();
  const board = await Board.findOne({ roomCode });
  if (!board) return res.status(404).json({ message: "Room code not found." });
  if (!board.participants.some(id => id.toString() === req.user.id)) {
    board.participants.push(req.user.id);
    await board.save();
  }
  res.json({ board });
});

router.get("/:roomCode", async (req, res) => {
  const result = await getBoardForUser(req.params.roomCode.toUpperCase(), req.user.id);
  if (result.error) return res.status(result.status).json({ message: result.error });
  const strokes = await Stroke.find({ board: result.board._id }).populate("user", "name").sort({ createdAt: 1 });
  res.json({
    board: result.board,
    isOwner: result.isOwner,
    strokes
  });
});

router.delete("/:roomCode/strokes", async (req, res) => {
  const result = await getBoardForUser(req.params.roomCode.toUpperCase(), req.user.id);
  if (result.error) return res.status(result.status).json({ message: result.error });
  if (!result.isOwner) return res.status(403).json({ message: "Only the owner can clear the board." });
  await Stroke.deleteMany({ board: result.board._id });
  req.app.get("io").to(result.board._id.toString()).emit("board:cleared");
  res.json({ message: "Board cleared." });
});

router.delete("/:roomCode/participants/:participantId", async (req, res) => {
  const result = await getBoardForUser(req.params.roomCode.toUpperCase(), req.user.id);
  if (result.error) return res.status(result.status).json({ message: result.error });
  if (!result.isOwner) return res.status(403).json({ message: "Only the owner can remove participants." });
  const targetId = req.params.participantId;
  if (targetId === result.board.owner._id.toString()) {
    return res.status(400).json({ message: "The owner cannot remove themselves." });
  }
  result.board.participants = result.board.participants.filter(p => p._id.toString() !== targetId);
  await result.board.save();
  req.app.get("io").to(result.board._id.toString()).emit("participant:removed", { userId: targetId });
  req.app.get("io").in(targetId).socketsLeave(result.board._id.toString());
  res.json({ message: "Participant removed." });
});

export default router;
