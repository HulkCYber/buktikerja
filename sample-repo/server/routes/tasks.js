const express = require("express");
const jwt = require("jsonwebtoken");
const pool = require("../db/pool");

const router = express.Router();

function requireLogin(req, res, next) {
  const header = req.headers.authorization || "";
  try {
    req.staffId = jwt.verify(header.replace("Bearer ", ""), process.env.JWT_SECRET).staffId;
    next();
  } catch {
    res.status(401).json({ error: "Please log in" });
  }
}

router.get("/", requireLogin, async (req, res) => {
  const result = await pool.query(
    "SELECT id, title, done FROM tasks WHERE staff_id = $1 ORDER BY created_at DESC",
    [req.staffId]
  );
  res.json(result.rows);
});

router.post("/", requireLogin, async (req, res) => {
  const title = String(req.body.title || "").trim();
  if (!title || title.length > 200) return res.status(400).json({ error: "Title must be 1 to 200 characters" });
  const result = await pool.query(
    "INSERT INTO tasks (staff_id, title) VALUES ($1, $2) RETURNING id, title, done",
    [req.staffId, title]
  );
  res.status(201).json(result.rows[0]);
});

router.patch("/:id/done", requireLogin, async (req, res) => {
  await pool.query("UPDATE tasks SET done = true WHERE id = $1 AND staff_id = $2", [req.params.id, req.staffId]);
  res.json({ ok: true });
});

module.exports = router;
