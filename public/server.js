const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const Database = require("better-sqlite3");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;

if (!ADMIN_PASSWORD || !SESSION_SECRET) {
  console.error("Set ADMIN_PASSWORD and SESSION_SECRET environment variables before starting.");
  process.exit(1);
}

const db = new Database(path.join(__dirname, "participants.db"));
db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS participants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    roll_no TEXT NOT NULL,
    email TEXT NOT NULL,
    mobile TEXT NOT NULL,
    event TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  )
`);

const EVENTS = [
  "Adventure",
  "DarkByte",
  "PromptPixel</>",
  "Chaos Theory"
];

app.use(helmet());
app.use(express.json({ limit: "10kb" }));
app.use(session({
  name: "event_admin_session",
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: 30 * 60 * 1000
  }
}));

const loginLimiter = rateLimit({
  windowMs: 15 *  60 * 1000,
  limit: 8,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many login attempts. Please try again later." }
});

function requireAdmin(req, res, next) {
  if (req.session && req.session.isAdmin) return next();
  return res.status(401).json({ error: "Admin login required." });
}

app.use(express.static(path.join(__dirname, "public")));

app.get("/api/events", (req, res) => res.json(EVENTS));

app.post("/api/register", (req, res) => {
  const { name, rollNo, email, mobile, event } = req.body || {};
  const clean = value => typeof value === "string" ? value.trim() : "";

  const participant = {
    name: clean(name),
    rollNo: clean(rollNo),
    email: clean(email).toLowerCase(),
    mobile: clean(mobile),
    event: clean(event)
  };

  if (Object.values(participant).some(value => !value)) {
    return res.status(400).json({ error: "Please complete every field." });
  }
  if (participant.name.length > 100 || participant.rollNo.length > 30 ||
      participant.email.length > 150 || participant.mobile.length > 20) {
    return res.status(400).json({ error: "One or more fields are too long." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(participant.email)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  if (!/^[0-9+()\-\s]{7,20}$/.test(participant.mobile)) {
    return res.status(400).json({ error: "Enter a valid mobile number." });
  }
  if (!EVENTS.includes(participant.event)) {
    return res.status(400).json({ error: "Please select a valid event." });
  }

  const insert = db.prepare(`
    INSERT INTO participants (name, roll_no, email, mobile, event)
    VALUES (@name, @rollNo, @email, @mobile, @event)
  `);
  const result = insert.run(participant);
  res.status(201).json({ message: "Registration successful!", id: result.lastInsertRowid });
});

app.post("/api/admin/login", loginLimiter, (req, res) => {
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const expected = Buffer.from(ADMIN_PASSWORD);
  const supplied = Buffer.from(password);
  const valid = expected.length === supplied.length &&
    crypto.timingSafeEqual(expected, supplied);

  if (!valid) return res.status(401).json({ error: "Incorrect admin password." });
  req.session.regenerate(err => {
    if (err) return res.status(500).json({ error: "Could not start admin session." });
    req.session.isAdmin = true;
    res.json({ message: "Logged in successfully." });
  });
});

app.get("/api/admin/participants", requireAdmin, (req, res) => {
  const rows = db.prepare(`
    SELECT id, name, roll_no AS rollNo, email, mobile, event, created_at AS registeredAt
    FROM participants
    ORDER BY id DESC
  `).all();
  res.json(rows);
});


function validateParticipant(body) {
  const clean = value => typeof value === "string" ? value.trim() : "";
  const participant = { name: clean(body?.name), rollNo: clean(body?.rollNo), email: clean(body?.email).toLowerCase(), mobile: clean(body?.mobile), event: clean(body?.event) };
  if (Object.values(participant).some(value => !value)) return { error: "Please complete every field." };
  if (participant.name.length > 100 || participant.rollNo.length > 30 || participant.email.length > 150 || participant.mobile.length > 20) return { error: "One or more fields are too long." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(participant.email)) return { error: "Enter a valid email address." };
  if (!/^[0-9+()\-\s]{7,20}$/.test(participant.mobile)) return { error: "Enter a valid mobile number." };
  if (!EVENTS.includes(participant.event)) return { error: "Please select a valid event." };
  return { participant };
}

app.put("/api/admin/participants/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid participant ID." });
  const { participant, error } = validateParticipant(req.body);
  if (error) return res.status(400).json({ error });
  const result = db.prepare(`UPDATE participants SET name=@name, roll_no=@rollNo, email=@email, mobile=@mobile, event=@event WHERE id=@id`).run({ ...participant, id });
  if (!result.changes) return res.status(404).json({ error: "Participant not found." });
  res.json({ message: "Participant details updated successfully." });
});

app.delete("/api/admin/participants/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid participant ID." });
  const result = db.prepare("DELETE FROM participants WHERE id = ?").run(id);
  if (!result.changes) return res.status(404).json({ error: "Participant not found." });
  res.json({ message: "Participant deleted successfully." });
});

app.post("/api/admin/logout", requireAdmin, (req, res) => {
  req.session.destroy(err => {
    if (err) return res.status(500).json({ error: "Could not log out." });
    res.clearCookie("event_admin_session");
    res.json({ message: "Logged out." });
  });
});

app.listen(PORT, () => console.log(`Event website running at http://localhost:${PORT}`));
