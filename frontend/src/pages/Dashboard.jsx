import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import React from "react";
export default function Dashboard({ user, onLogout }) {
  const [boards, setBoards] = useState([]);
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function loadBoards() {
    try { const res = await api.get("/boards/mine"); setBoards(res.data.boards); }
    catch (err) { setError(err.response?.data?.message || "Could not load boards."); }
  }
  useEffect(() => { loadBoards(); }, []);

  async function createBoard(e) {
    e.preventDefault(); setError("");
    try {
      const res = await api.post("/boards", { name });
      navigate(`/board/${res.data.board.roomCode}`);
    } catch (err) { setError(err.response?.data?.message || "Could not create board."); }
  }

  async function joinBoard(e) {
    e.preventDefault(); setError("");
    try {
      const res = await api.post("/boards/join", { roomCode });
      navigate(`/board/${res.data.board.roomCode}`);
    } catch (err) { setError(err.response?.data?.message || "Could not join board."); }
  }

  return (
    <main className="dashboard">
      <header className="topbar">
        <a className="logo" href="/">✦ LiveBoard</a>
        <div className="user-actions"><span>Hi, {user.name}</span><button className="ghost-btn" onClick={onLogout}>Log out</button></div>
      </header>
      <section className="welcome">
        <p className="eyebrow">YOUR CREATIVE SPACE</p>
        <h1>Ideas are better <span>together.</span></h1>
        <p className="muted">Create a board or join your team with a room code.</p>
      </section>
      {error && <p className="error">{error}</p>}
      <section className="action-grid">
        <form className="action-card" onSubmit={createBoard}>
          <div className="card-icon">＋</div><h2>Create a board</h2><p className="muted">Start a new shared whiteboard and invite others.</p>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Board name (optional)" />
          <button className="primary-btn">Create board</button>
        </form>
        <form className="action-card" onSubmit={joinBoard}>
          <div className="card-icon">↗</div><h2>Join a board</h2><p className="muted">Enter the room code shared by the owner.</p>
          <input value={roomCode} onChange={e => setRoomCode(e.target.value.toUpperCase())} required placeholder="e.g. A1B2C3" maxLength="6" />
          <button className="secondary-btn">Join board</button>
        </form>
      </section>
      <section className="boards-section">
        <h2>Your recent boards</h2>
        {boards.length === 0 ? <p className="muted">No boards yet. Create one to get started.</p> :
          <div className="board-list">{boards.map(board => <button className="board-item" key={board._id} onClick={() => navigate(`/board/${board.roomCode}`)}>
            <span className="board-symbol">▦</span><span><strong>{board.name}</strong><small>Room code: {board.roomCode}</small></span><span className="arrow">→</span>
          </button>)}</div>}
      </section>
    </main>
  );
}
