import { z } from "zod";

export const phoneSchema = z.object({
  phone_number: z.string()
    .trim()
    .regex(/^[0-9]{7,15}$/, "Phone must be digits (7-15).")
});

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, "Full name must be at least 2 characters"),
  phone_number: z.string().trim().regex(/^[0-9]{7,15}$/, "Phone must be digits (7-15)"),
  vehicle_number: z.string().trim().min(4, "Vehicle number must be at least 4 characters").max(20, "Vehicle number must be at most 20 characters")
});

export const serviceRequestSchema = z.object({
  user_id: z.number().int().positive("User ID must be a positive integer"),
  service_type: z.string().trim().min(1, "Service type is required"),
  vehicle_number: z.string().trim().min(4, "Vehicle number must be at least 4 characters").max(20, "Vehicle number must be at most 20 characters"),
  time_slot: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/, "Time slot must be in format YYYY-MM-DD HH:MM")
});

export const washerLoginSchema = z.object({
  phone_number: z.string().trim().regex(/^[0-9]{7,15}$/, "Phone must be digits (7-15)"),
});

export const acceptRequestSchema = z.object({
  washer_id: z.number().int().positive("Washer ID must be a positive integer"),
});