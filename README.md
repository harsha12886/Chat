# Roomline

Roomline is a production-ready, adaptive full-stack **MERN Real-Time Chat Application** built with MongoDB, Express, React (Vite + TypeScript), Node.js, and Socket.io.

It provides instant room-based messaging, multi-tab-safe online/offline presence, typing indicators, unread message counters, cursor-paginated history, in-room message search, edit/delete ownership enforcement, public room discovery, and invite-gated private rooms—wrapped in a responsive light/dark/system glassmorphic interface.

---

## Key Features

- **Authentication & Profile**: Register, login, logout, protected `/api/auth/me` session restore, customizable display name, bio, avatar image URL or initials badge color, and live online status.
- **Real-Time Messaging (Socket.io)**: Instant message delivery with JWT-authenticated WebSocket handshakes, optimistic UI rendering with `clientTempId` deduplication and retry state, typing indicators, timestamps, and automatic reconnection handling banner.
- **Rooms & Access Control**: Create public or private rooms, discover open public spaces, join private rooms via invite codes, owner-only invite regeneration, live member list panels, and room leave flow.
- **Persistent History & Search**: MongoDB storage with compound indexes for fast cursor pagination ("Load older messages" + infinite upward scroll with preserved scroll position), auto-scroll with floating **"Jump to latest"** pill, room-scoped search drawer, and real-time message edit/delete synced to all members.
- **Adaptive Responsive UI**: Smooth light / dark / system theme switching synchronized with `prefers-color-scheme`, split-pane desktop layout (`1440px`), tablet adaptation (`768px`), and collapsible slide-over navigation drawer on mobile (`375px`).

---

## Architecture

```text
Chat/
├── package.json              # Convenience workspace scripts
├── server/
│   ├── .env.example          # Backend environment template
│   ├── src/
│   │   ├── index.ts          # HTTP + Socket.io bootstrap & graceful shutdown
│   │   ├── app.ts            # Express app (helmet, CORS, rate limiters, routes)
│   │   ├── config/           # Zod env validation & Mongoose DB connector
│   │   ├── models/           # User, Room, Message, ReadState (indexed)
│   │   ├── middleware/       # JWT auth, Zod validation, rate limits, error handler
│   │   ├── services/         # Shared message persistence & authorization helpers
│   │   ├── controllers/      # auth, user, room, message controllers
│   │   ├── routes/           # REST API routers
│   │   ├── socket/           # JWT handshake, multi-tab presence, room/message handlers
│   │   └── scripts/seed.ts   # Optional idempotent seed script
│   └── tests/
│       └── integration.test.ts
├── client/
│   ├── .env.example          # Frontend environment template
│   ├── components.json       # Registry configuration (@magicui, @aceternity, @react-bits)
│   └── src/
│       ├── context/          # ThemeContext, AuthContext, ChatContext
│       ├── lib/              # Typed REST client, Socket.io manager, formatting utilities
│       └── components/       # UI primitives, auth, layout, chat, modals, common
└── scripts/
    └── e2e-verify.mjs        # Headless dual-user Playwright verification suite
```

### Security Controls
- **Password Hashing**: `bcryptjs` (10 salt rounds), `passwordHash` excluded from queries by default.
- **JWT Authentication**: Enforced via `Authorization: Bearer <token>` on HTTP routes and `socket.handshake.auth.token` on Socket.io handshakes.
- **Authorization**: Strict room membership verification before reading/searching/sending messages or joining Socket.io rooms; invite code verification on private rooms; sender-only edit and delete checks.
- **Input Sanitization**: Server-side HTML/script stripping (`sanitize-html`) neutralizing `<script>`, event handlers, and unsafe URI schemes prior to persistence, paired with React's safe text rendering.
- **Hardening**: `helmet`, explicit CORS allow-list, Zod request validation, `express-rate-limit` on auth and API routes, and per-socket sliding-window rate limits for message sends and typing events.

---

## REST API Reference

All endpoints except `/api/health`, `/api/auth/register`, and `/api/auth/login` require `Authorization: Bearer <jwt>`.

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service and MongoDB readiness check |
| `POST` | `/api/auth/register` | Register a new account and receive JWT |
| `POST` | `/api/auth/login` | Sign in with email or username and password |
| `POST` | `/api/auth/logout` | Persist last-seen timestamp on sign-out |
| `GET` | `/api/auth/me` | Fetch the authenticated user's profile |
| `PATCH` | `/api/users/me` | Update display name, bio, avatar color, or URL |
| `GET` | `/api/users/:userId` | View public user profile and online status |
| `GET` | `/api/rooms` | List rooms joined by the current user with unread counts |
| `GET` | `/api/rooms/discover` | Discover public rooms (private rooms excluded) |
| `POST` | `/api/rooms` | Create a public or private room |
| `POST` | `/api/rooms/join-by-code` | Join a private room using its invite code |
| `GET` | `/api/rooms/:roomId` | Room summary and member list with online status |
| `POST` | `/api/rooms/:roomId/join` | Join a public room (or private room with valid code) |
| `POST` | `/api/rooms/:roomId/leave` | Leave a joined room |
| `POST` | `/api/rooms/:roomId/invite/regenerate` | Owner-only invite code reset for private rooms |
| `POST` | `/api/rooms/:roomId/read` | Update user's persisted `ReadState` for the room |
| `GET` | `/api/rooms/:roomId/messages` | Cursor-paginated messages (`?before=<id>&limit=35`) |
| `GET` | `/api/rooms/:roomId/messages/search` | Search room messages (`?q=<term>`) |
| `POST` | `/api/rooms/:roomId/messages` | Send a message (REST fallback / API send) |
| `PATCH` | `/api/rooms/:roomId/messages/:messageId` | Edit own message |
| `DELETE` | `/api/rooms/:roomId/messages/:messageId` | Soft-delete own message |

---

## Socket.io Events

Authenticate during connection with `io(url, { auth: { token } })`.

### Client → Server
| Event | Payload | Purpose |
| --- | --- | --- |
| `room:join` | `{ roomId }` | Subscribe socket to a joined room |
| `room:leave` | `{ roomId }` | Unsubscribe from a room and clear typing |
| `message:send` | `{ roomId, content, clientTempId? }` | Persist and broadcast a message with ack |
| `message:edit` | `{ roomId, messageId, content }` | Edit own message and broadcast update |
| `message:delete` | `{ roomId, messageId }` | Soft-delete own message and broadcast deletion |
| `typing:start` | `{ roomId }` | Broadcast typing indicator to room peers |
| `typing:stop` | `{ roomId }` | Clear typing indicator for room peers |

### Server → Client
| Event | Payload | Purpose |
| --- | --- | --- |
| `presence:sync` | `{ onlineUserIds }` | Initial snapshot of online user IDs |
| `presence:update` | `{ userId, status, lastSeenAt }` | Live online/offline transition |
| `message:new` | `{ message }` | New message broadcast to room members |
| `message:updated` | `{ message }` | Real-time message edit broadcast |
| `message:deleted` | `{ message }` | Real-time soft-delete broadcast |
| `typing:update` | `{ roomId, userId, displayName, isTyping }` | Peer typing indicator state |
| `room:member_joined` | `{ roomId, member }` | Live addition to room member panel |
| `room:member_left` | `{ roomId, userId }` | Live removal from room member panel |

---

## Local Setup

### Prerequisites
- Node.js 20+ (tested on Node.js 24)
- MongoDB Atlas URI or local `mongod` instance (or set `USE_IN_MEMORY_DB=true` for local demo/testing without installing MongoDB)

### 1. Install Dependencies
```bash
npm install --prefix server
npm install --prefix client
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` in both directories and set your values:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

### 3. Seed Sample Rooms (Optional)
```bash
npm --prefix server run seed
```
Seeds four neutral public rooms (`#general`, `#design-lab`, `#release-notes`, `#random`) and one private invite-only room (`Ops Vault`, printing its invite code to the terminal).

### 4. Start Development Servers
```bash
# Terminal 1 — Backend API & Socket.io (http://localhost:5000)
npm --prefix server run dev

# Terminal 2 — Frontend Vite app (http://localhost:5173)
npm --prefix client run dev
```

---

## Testing & Verification Commands

```bash
# Backend static checks & build
npm --prefix server run typecheck
npm --prefix server run lint
npm --prefix server run build

# Backend API + Socket.io integration tests
npm --prefix server test

# Frontend static checks & build
npm --prefix client run typecheck
npm --prefix client run lint
npm --prefix client run build

# Dual-user headless Playwright E2E verification (with app running on :5173)
node scripts/e2e-verify.mjs
```

---

## Verification Summary

All static checks, builds, backend integration tests, branding audits, and dual-user Playwright E2E checks passed:

- **Backend**: `typecheck` (0 errors), `lint` (0 errors/warnings), `build` (clean), `vitest run` (**6/6 passed** — health, auth/bcrypt/JWT, XSS profile sanitization, public & private room access control/invite regeneration, cursor pagination/search/owner-only edit & delete, Socket.io JWT handshake & real-time events).
- **Frontend**: `typecheck` (0 errors), `lint` (0 errors/warnings), `build` (clean code-split bundle via Vite 8).
- **Playwright E2E (`1440×900`, `768×1024`, `375×812`)**: **17/17 passed** with two concurrent browser contexts (`Alice` & `Bob`), verifying registration/login, public/private room creation, discovery isolation, typing indicators, instant message delivery without duplicates, XSS sanitization, live edit/delete sync, in-room search, light/dark theme switching, unread counters, reload persistence, HTTP `403` unauthorized private-room rejection, mobile drawer behavior, zero horizontal overflow, and **0** console/page/network/WebSocket errors.
- **Branding Audit**: Automated repository scan confirmed zero third-party company, organization, or internship program names anywhere in source, metadata, seed data, or documentation.

---

## Deployment Notes

- **Backend (`server/`)**:
  - Build with `npm run build` and start with `npm start`.
  - Set `NODE_ENV=production`, a strong `JWT_SECRET` (32+ chars), managed `MONGODB_URI`, and `CLIENT_ORIGIN` pointing to your deployed frontend origin(s).
  - Never enable `USE_IN_MEMORY_DB` in production (it is strictly ignored when `NODE_ENV=production`).
- **Frontend (`client/`)**:
  - Build static assets with `npm run build` (outputs to `client/dist/`).
  - Set `VITE_API_URL` and `VITE_SOCKET_URL` to your deployed backend HTTPS origin before building.
  - Ensure your host supports WebSocket upgrades (`wss://`) for Socket.io.
