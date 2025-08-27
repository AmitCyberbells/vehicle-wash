import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { z } from "zod"; // Add zod import
import pool from "./db.js";
import { phoneSchema, registerSchema, serviceRequestSchema, washerLoginSchema, acceptRequestSchema } from "./validators.js";

const app = express();

app.use(express.json());
app.use(cors());
app.use(helmet());
app.use(morgan("dev"));
app.use((req, res, next) => {
  console.log("➡️ Incoming request:", req.method, req.url);
  next();
});

/**
 * POST /auth/login
 * Body: { phone_number }
 * If user exists -> return user, else -> is_new_user true
 */
app.post("/auth/login", async (req, res) => {
  try {
    const parse = phoneSchema.safeParse(req.body);
    if (!parse.success) {
      return res.status(400).json({ success: false, errors: parse.error.issues });
    }
    const { phone_number } = parse.data;

    const [rows] = await pool.query(
      "SELECT id, full_name, phone_number, vehicle_number, created_at, updated_at FROM users WHERE phone_number = ? LIMIT 1",
      [phone_number]
    );

    if (rows.length) {
      return res.json({
        success: true,
        is_new_user: false,
        user: rows[0]
      });
    }

    return res.json({ success: true, is_new_user: true });
  } catch (err) {
    console.error("🔥 Error in /auth/login:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

/**
 * POST /auth/register
 * Body: { full_name, phone_number, vehicle_number }
 * Creates a new user
 */
app.post("/auth/register", async (req, res) => {
  console.log("📩 /auth/register called, body:", req.body);

  try {
    const parse = registerSchema.safeParse(req.body);
    if (!parse.success) {
      console.log("❌ Validation failed:", parse.error.issues);
      return res.status(400).json({ success: false, errors: parse.error.issues });
    }
    const { full_name, phone_number, vehicle_number } = parse.data;

    const [existing] = await pool.query(
      "SELECT id FROM users WHERE phone_number = ? LIMIT 1",
      [phone_number]
    );
    if (existing.length) {
      console.log("⚠️ Phone already exists:", phone_number);
      return res.status(409).json({ success: false, message: "Phone already registered" });
    }

    const [result] = await pool.query(
      "INSERT INTO users (full_name, phone_number, vehicle_number) VALUES (?, ?, ?)",
      [full_name, phone_number, vehicle_number]
    );

    console.log("✅ User inserted:", result.insertId);

    return res.status(201).json({
      success: true,
      message: "User registered successfully",
      user: { id: result.insertId, full_name, phone_number, vehicle_number }
    });
  } catch (err) {
    console.error("🔥 Error in /auth/register:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

/**
 * POST /services/request
 * Body: { user_id, service_type, vehicle_number, time_slot }
 * Creates a new service request 
 */
app.post("/services/request", async (req, res) => {
  console.log("📩 /services/request called, body:", req.body);

  try {
    const parse = serviceRequestSchema.safeParse(req.body);
    if (!parse.success) {
      console.log("❌ Validation failed:", parse.error.issues);
      return res.status(400).json({ success: false, errors: parse.error.issues });
    }
    const { user_id, service_type, vehicle_number, time_slot } = parse.data;

    const [user] = await pool.query(
      "SELECT id FROM users WHERE id = ? LIMIT 1",
      [user_id]
    );
    if (!user.length) {
      console.log("⚠️ User not found:", user_id);
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const [vehicleCheck] = await pool.query(
      "SELECT id FROM users WHERE id = ? AND vehicle_number = ? LIMIT 1",
      [user_id, vehicle_number]
    );
    if (!vehicleCheck.length) {
      console.log("⚠️ Vehicle number does not match user:", vehicle_number);
      return res.status(400).json({ success: false, message: "Vehicle number does not match user" });
    }

    const [result] = await pool.query(
      "INSERT INTO service_requests (user_id, service_type, vehicle_number, time_slot, status) VALUES (?, ?, ?, ?, ?)",
      [user_id, service_type, vehicle_number, time_slot, "Pending"]
    );

    console.log("✅ Service request created:", result.insertId);

    return res.status(201).json({
      success: true,
      message: "Service request created successfully",
      request: { id: result.insertId, user_id, service_type, vehicle_number, time_slot, status: "Pending" }
    });
  } catch (err) {
    console.error("🔥 Error in /services/request:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

/**
 * POST /washers/login
 * Body: { phone_number }
 * Login for washers
 */
app.post("/washers/login", async (req, res) => {
  try {
    const parse = washerLoginSchema.safeParse(req.body);
    if (!parse.success) {
      console.log("❌ Validation failed:", parse.error.issues);
      return res.status(400).json({ success: false, errors: parse.error.issues });
    }
    const { phone_number } = parse.data;

    const [rows] = await pool.query(
      "SELECT id, full_name, phone_number, created_at, updated_at FROM washers WHERE phone_number = ? LIMIT 1",
      [phone_number]
    );

    if (rows.length) {
      return res.json({
        success: true,
        is_new_washer: false,
        washer: rows[0]
      });
    }

    return res.json({ success: true, is_new_washer: true });
  } catch (err) {
    console.error("🔥 Error in /washers/login:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

/**
 * POST /washers/register
 * Body: { full_name, phone_number }
 * Register a new washer
 */
app.post("/washers/register", async (req, res) => {
  console.log("📩 /washers/register called, body:", req.body);

  try {
    const parse = washerLoginSchema.extend({
      full_name: z.string().trim().min(2, "Full name must be at least 2 characters")
    }).safeParse(req.body);
    if (!parse.success) {
      console.log("❌ Validation failed:", parse.error.issues);
      return res.status(400).json({ success: false, errors: parse.error.issues });
    }
    const { full_name, phone_number } = parse.data;

    const [existing] = await pool.query(
      "SELECT id FROM washers WHERE phone_number = ? LIMIT 1",
      [phone_number]
    );
    if (existing.length) {
      console.log("⚠️ Phone already exists:", phone_number);
      return res.status(409).json({ success: false, message: "Phone already registered" });
    }

    const [result] = await pool.query(
      "INSERT INTO washers (full_name, phone_number) VALUES (?, ?)",
      [full_name, phone_number]
    );

    console.log("✅ Washer inserted:", result.insertId);

    return res.json({
      success: true,
      message: "Washer registered successfully",
      washer: { id: result.insertId, full_name, phone_number }
    });
  } catch (err) {
    console.error("🔥 Error in /washers/register:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

/**
 * GET /services/pending
 * Get all pending service requests
 */
app.get("/services/pending", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT sr.id, sr.user_id, u.full_name AS user_name, u.phone_number AS user_phone, sr.service_type, sr.vehicle_number, sr.time_slot, sr.status " +
      "FROM service_requests sr JOIN users u ON sr.user_id = u.id WHERE sr.status = 'Pending'"
    );

    return res.json({
      success: true,
      requests: rows
    });
  } catch (err) {
    console.error("🔥 Error in /services/pending:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

/**
 * POST /services/accept/:id
 * Body: { washer_id }
 * Accept a service request
 */
app.post("/services/accept/:id", async (req, res) => {
  const requestId = req.params.id;
  console.log("📩 /services/accept called for request ID:", requestId, "body:", req.body);

  try {
    const parse = acceptRequestSchema.safeParse(req.body);
    if (!parse.success) {
      console.log("❌ Validation failed:", parse.error.issues);
      return res.status(400).json({ success: false, errors: parse.error.issues });
    }
    const { washer_id } = parse.data;

    const [washer] = await pool.query(
      "SELECT id FROM washers WHERE id = ? LIMIT 1",
      [washer_id]
    );
    if (!washer.length) {
      console.log("⚠️ Washer not found:", washer_id);
      return res.status(404).json({ success: false, message: "Washer not found" });
    }

    const [result] = await pool.query(
      "UPDATE service_requests SET status = 'Confirmed', washer_id = ? WHERE id = ? AND status = 'Pending'",
      [washer_id, requestId]
    );

    if (result.affectedRows === 0) {
      console.log("⚠️ Request not found or already accepted:", requestId);
      return res.status(400).json({ success: false, message: "Request not found or already accepted" });
    }

    console.log("✅ Request accepted:", requestId);

    return res.json({
      success: true,
      message: "Request accepted successfully"
    });
  } catch (err) {
    console.error("🔥 Error in /services/accept:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

/**
 * Health check
 */
app.get("/health", (_, res) => {
  res.json({ ok: true, env: process.env.NODE_ENV });
});

const PORT = Number(process.env.PORT || 3000);

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});