import mongoose from "mongoose";

const strokeSchema = new mongoose.Schema({
  board: { type: mongoose.Schema.Types.ObjectId, ref: "Board", required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  points: {
    type: [{ x: Number, y: Number }],
    required: true
  },
  color: { type: String, default: "#111827" },
  brushSize: { type: Number, default: 4 }
}, { timestamps: true });

export default mongoose.model("Stroke", strokeSchema);
