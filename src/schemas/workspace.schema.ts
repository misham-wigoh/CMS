import { z } from "zod";
import { ROLE_RANK } from "@/lib/permissions";

export const workspaceCreateSchema = z.object({
  name: z.string().trim().min(2, "Workspace name must be at least 2 characters").max(64),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens")
    .min(2)
    .max(48)
    .optional(),
});

export const workspaceUpdateSchema = z.object({
  name: z.string().trim().min(2).max(64),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens")
    .min(2)
    .max(48),
});

export const memberInviteSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  role: z.enum(["admin", "editor", "viewer"]),
  environmentIds: z.array(z.string()).default([]),
});

export const memberUpdateSchema = z.object({
  role: z.enum(["owner", "admin", "editor", "viewer"]),
});

export const apiKeyCreateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(64),
  environmentId: z.string().min(1, "Choose an environment"),
  permissions: z.array(z.enum(["delivery.read"])).min(1).default(["delivery.read"]),
});

export const assetUpdateSchema = z.object({
  altText: z.string().trim().max(500).default(""),
});

export const environmentCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Environment name must be at least 2 characters")
    .max(32)
    .regex(/^[a-z][a-z0-9-]*$/, "Use lowercase letters, numbers and hyphens"),
  cloneFrom: z.string().optional(),
});

export const deliveryQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().optional(),
  q: z.string().trim().max(120).optional(),
  order: z.string().optional(),
  include: z.coerce.number().int().min(0).max(3).default(0),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[a-zA-Z]/, "Include at least one letter")
    .regex(/[0-9]/, "Include at least one number"),
});

export function isAssignableRole(role: string): role is keyof typeof ROLE_RANK {
  return role in ROLE_RANK;
}
