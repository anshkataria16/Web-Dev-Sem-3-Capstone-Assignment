import mongoose from "mongoose";

const boardSchema = new mongoose.Schema({
  roomCode: { type: String, required: true, unique: true },
  name: { type: String, default: "Untitled board" },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }]
}, { timestamps: true });

export default mongoose.model("Board", boardSchema);
