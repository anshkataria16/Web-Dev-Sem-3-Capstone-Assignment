import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
import React from "react";
export default function Auth({ mode, onAuth }) {
  const isRegister = mode === "register";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  function update(e) { setForm({ ...form, [e.target.name]: e.target.value }); }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await api.post(`/auth/${isRegister ? "register" : "login"}`, form);
      localStorage.setItem("liveboard_token", response.data.token);
      onAuth(response.data.user);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong.");
    } finally { setBusy(false); }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="brand-mark">✦</div>
        <p className="eyebrow">COLLABORATE IN REAL TIME</p>
        <h1>{isRegister ? "Create your account" : "Welcome back"}</h1>
        <p className="muted">A shared space for ideas, sketches, and teamwork.</p>
        <form onSubmit={submit} className="form">
          {isRegister && <label>Your name<input name="name" value={form.name} onChange={update} required placeholder="e.g. Ansh Kataria" /></label>}
          <label>Email address<input type="email" name="email" value={form.email} onChange={update} required placeholder="you@example.com" /></label>
          <label>Password<input type="password" name="password" value={form.password} onChange={update} required minLength="6" placeholder="At least 6 characters" /></label>
          {error && <p className="error">{error}</p>}
          <button className="primary-btn" disabled={busy}>{busy ? "Please wait..." : isRegister ? "Create account" : "Log in"}</button>
        </form>
        <p className="switch-auth">{isRegister ? "Already have an account?" : "New to LiveBoard?"} <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Log in" : "Create account"}</Link></p>
      </section>
    </main>
  );
}
