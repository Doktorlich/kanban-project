import { z } from "zod";

export const addMemberSchema = z.object({
    email: z
        .string()
        .trim()
        .pipe(z.email({ message: "Invalid email address" })),
});

export const updateMembersSchema = z.object({
    add: z
        .array(
            z
                .string()
                .trim()
                .pipe(z.email({ message: "Invalid email address" })),
        )
        .max(50)
        .default([]),
    roles: z
        .array(z.object({ memberId: z.number().int().positive(), role: z.enum(["owner", "member"]) }))
        .max(100)
        .default([]),
    remove: z.array(z.number().int().positive()).max(100).default([]),
});

export const updateMemberRoleSchema = z.object({
    role: z.enum(["owner", "member"]),
});
