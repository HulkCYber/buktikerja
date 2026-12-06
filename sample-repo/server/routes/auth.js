const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { z } = require("zod");
const pool = require("../db/pool");

const router = express.Router();
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(8) });

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Email or password format is wrong" });

  const { email, password } = parsed.data;
  const result = await pool.query("SELECT id, password_hash FROM staff WHERE email = $1", [email]);
  const staff = result.rows[0];
  const match = staff && (await bcrypt.compare(password, staff.password_hash));
  if (!match) return res.status(401).json({ error: "Wrong email or password" });

  const token = jwt.sign({ staffId: staff.id }, process.env.JWT_SECRET, { expiresIn: "8h" });
  res.json({ token });
});

router.post("/register", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Email or password format is wrong" });
  const hash = await bcrypt.hash(parsed.data.password, 12);
  await pool.query("INSERT INTO staff (email, password_hash) VALUES ($1, $2)", [parsed.data.email, hash]);
  res.status(201).json({ ok: true });
});

module.exports = router;
