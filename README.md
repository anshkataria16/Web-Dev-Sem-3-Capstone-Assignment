# LiveBoard – Shared Whiteboard

A beginner-friendly MERN + Socket.IO capstone project.

## Features
- Register and login with bcrypt password hashing and JWT authentication
- Create a board and join with a room code
- Draw on an HTML canvas with colour and brush-size controls
- Broadcast and persist strokes using Socket.IO and MongoDB
- Restore saved strokes when the board is reopened
- Owner-only clear board and remove participant actions
- Live online participant list

## Requirements
- Node.js (LTS)
- MongoDB local service or MongoDB Atlas database
- VS Code

## 1. Backend setup
Open a terminal:

```bash
cd backend
npm install
```

Copy `.env.example` to `.env` and set `MONGODB_URI` and a long random `JWT_SECRET`.
For local MongoDB, the example URI works if MongoDB is running locally.

Start backend:

```bash
npm run dev
```

The API runs at `http://localhost:5000`.

## 2. Frontend setup
Open a second terminal:

```bash
cd frontend
npm install
```

Copy `.env.example` to `.env`, then run:

```bash
npm run dev
```

Open the Vite URL shown in the terminal, usually `http://localhost:5173`.

## 3. Test real-time drawing
1. Register one user and create a board.
2. Copy the room code.
3. Open a second browser window or incognito window and register another user.
4. Join using the room code.
5. Draw in either window; the other window should receive the stroke.
6. Refresh and verify the drawing is restored.
7. Test owner clear/remove controls.

## Important implementation notes
- The server checks board membership before accepting a stroke.
- Owner-only actions are checked by the backend.
- Room codes are generated randomly and checked for uniqueness.
- For production deployment, configure HTTPS, secure secrets, allowed CORS origins, and rate limiting.
- This starter project stores strokes as individual records. A production app may batch strokes for efficiency.
