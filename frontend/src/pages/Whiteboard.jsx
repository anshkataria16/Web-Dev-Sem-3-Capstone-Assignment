import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { io } from "socket.io-client";
import api from "../api";
import React from "react";
const SERVER = import.meta.env.VITE_API_URL || "http://localhost:5000";
const socketServer = SERVER.replace(/\/api\/?$/, "");

export default function Whiteboard({ user }) {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const currentRef = useRef([]);
  const socketRef = useRef(null);
  const [board, setBoard] = useState(null);
  const [isOwner, setIsOwner] = useState(false);
  const [participants, setParticipants] = useState([]);
  const [color, setColor] = useState("#111827");
  const [brushSize, setBrushSize] = useState(4);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const drawStroke = useCallback((ctx, stroke) => {
    if (!stroke?.points?.length) return;
    ctx.strokeStyle = stroke.color || "#111827";
    ctx.lineWidth = stroke.brushSize || 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length; i++) ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    if (stroke.points.length === 1) ctx.lineTo(stroke.points[0].x + 0.1, stroke.points[0].y + 0.1);
    ctx.stroke();
  }, []);

  const redrawAll = useCallback(strokes => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    strokes.forEach(stroke => drawStroke(ctx, stroke));
  }, [drawStroke]);

  useEffect(() => {
    let active = true;
    async function start() {
      try {
        const response = await api.get(`/boards/${roomCode}`);
        if (!active) return;
        setBoard(response.data.board);
        setIsOwner(response.data.isOwner);
        const canvas = canvasRef.current;
        if (canvas) {
          canvas.width = canvas.clientWidth;
          canvas.height = canvas.clientHeight;
          redrawAll(response.data.strokes);
        }
        const token = localStorage.getItem("liveboard_token");
        const socket = io(socketServer, { auth: { token } });
        socketRef.current = socket;
        socket.on("connect", () => {
          socket.emit("room:join", { roomCode }, result => {
            if (!result?.ok) setError(result?.message || "Could not join live room.");
          });
        });
        socket.on("stroke:new", stroke => {
          if (stroke.user.id !== user.id) drawStroke(canvasRef.current.getContext("2d"), stroke);
        });
        socket.on("board:cleared", () => redrawAll([]));
        socket.on("participants:online", list => setParticipants(list));
        socket.on("participant:removed", data => {
          if (data.userId === user.id) {
            setError("The board owner removed you from this room.");
            socket.disconnect();
          }
        });
        socket.on("connect_error", err => setError(err.message || "Socket connection failed."));
      } catch (err) {
        setError(err.response?.data?.message || "Could not open this board.");
      } finally { if (active) setLoading(false); }
    }
    start();
    return () => { active = false; socketRef.current?.disconnect(); };
  }, [roomCode, user.id, drawStroke, redrawAll]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const old = canvas.toDataURL();
      const w = canvas.clientWidth, h = canvas.clientHeight;
      canvas.width = w; canvas.height = h;
      const img = new Image();
      img.onload = () => canvas.getContext("2d").drawImage(img, 0, 0);
      img.src = old;
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  function position(e) {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  function startDraw(e) {
    if (!board || error) return;
    canvasRef.current.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    currentRef.current = [position(e)];
  }
  function moveDraw(e) {
    if (!drawingRef.current) return;
    const point = position(e);
    const points = currentRef.current;
    points.push(point);
    const ctx = canvasRef.current.getContext("2d");
    ctx.strokeStyle = color; ctx.lineWidth = Number(brushSize);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (points.length === 1) {
      ctx.beginPath(); ctx.moveTo(point.x, point.y); ctx.lineTo(point.x + 0.1, point.y + 0.1); ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(points[points.length - 2].x, points[points.length - 2].y);
      ctx.lineTo(point.x, point.y); ctx.stroke();
    }
  }
  function endDraw() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const points = currentRef.current;
    if (points.length) {
      socketRef.current?.emit("stroke:draw", { roomCode, points, color, brushSize: Number(brushSize) }, result => {
        if (!result?.ok) setError(result?.message || "Could not save drawing.");
      });
    }
    currentRef.current = [];
  }

  async function clearBoard() {
    if (!window.confirm("Clear all drawings from this board?")) return;
    try { await api.delete(`/boards/${roomCode}/strokes`); redrawAll([]); }
    catch (err) { setError(err.response?.data?.message || "Could not clear board."); }
  }
  async function removeParticipant(id) {
    if (!window.confirm("Remove this participant?")) return;
    try { await api.delete(`/boards/${roomCode}/participants/${id}`); }
    catch (err) { setError(err.response?.data?.message || "Could not remove participant."); }
  }
  async function copyCode() {
    try { await navigator.clipboard.writeText(roomCode); alert("Room code copied!"); }
    catch { alert(`Room code: ${roomCode}`); }
  }

  if (loading) return <div className="loading">Opening board...</div>;
  return (
    <main className="whiteboard-page">
      <header className="board-topbar">
        <button className="ghost-btn" onClick={() => navigate("/")}>← Dashboard</button>
        <div className="board-title"><strong>{board?.name || "LiveBoard"}</strong><span>Room: {roomCode}</span><button className="tiny-btn" onClick={copyCode}>Copy code</button></div>
        <div className="owner-label">{isOwner ? "OWNER" : "PARTICIPANT"}</div>
      </header>
      {error && <div className="notice">{error}<button onClick={() => setError("")}>×</button></div>}
      <div className="board-layout">
        <aside className="toolbar">
          <h3>Tools</h3>
          <label>Brush colour<input type="color" value={color} onChange={e => setColor(e.target.value)} /></label>
          <label>Brush size <b>{brushSize}px</b><input type="range" min="1" max="30" value={brushSize} onChange={e => setBrushSize(e.target.value)} /></label>
          <div className="tool-hint">Click and drag on the canvas to draw.</div>
          {isOwner && <button className="danger-btn" onClick={clearBoard}>Clear board</button>}
          <hr />
          <h3>Online ({participants.length})</h3>
          <div className="participant-list">{participants.map(p => <div className="participant" key={p.id}><span className="online-dot"></span><span>{p.name}{p.id === user.id ? " (you)" : ""}</span>{isOwner && p.id !== user.id && <button title="Remove participant" onClick={() => removeParticipant(p.id)}>×</button>}</div>)}</div>
        </aside>
        <section className="canvas-wrap">
          <canvas ref={canvasRef} onPointerDown={startDraw} onPointerMove={moveDraw} onPointerUp={endDraw} onPointerCancel={endDraw} onPointerLeave={endDraw} />
        </section>
      </div>
    </main>
  );
}
