import { z } from "zod";

export const addMemberSchema = z.object({
    email: z
        .string()
        .trim()
        .pipe(z.email({ message: "Invalid email address" })),
});

export const updateMemberRoleSchema = z.object({
    role: z.enum(["owner", "member"]),
});
