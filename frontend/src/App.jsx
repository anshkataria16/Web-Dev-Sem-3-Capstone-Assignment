import React from "react";
import { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import api from "./api";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Whiteboard from "./pages/Whiteboard";
export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("liveboard_token");
    if (!token) { setChecking(false); return; }
    api.get("/auth/me")
      .then(res => setUser(res.data.user))
      .catch(() => localStorage.removeItem("liveboard_token"))
      .finally(() => setChecking(false));
  }, []);

  function logout() {
    localStorage.removeItem("liveboard_token");
    setUser(null);
  }

  if (checking) return <div className="loading">Loading LiveBoard...</div>;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" /> : <Auth mode="login" onAuth={setUser} />} />
      <Route path="/register" element={user ? <Navigate to="/" /> : <Auth mode="register" onAuth={setUser} />} />
      <Route path="/" element={user ? <Dashboard user={user} onLogout={logout} /> : <Navigate to="/login" />} />
      <Route path="/board/:roomCode" element={user ? <Whiteboard user={user} /> : <Navigate to="/login" />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
