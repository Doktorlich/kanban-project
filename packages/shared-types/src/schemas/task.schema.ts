import { z } from "zod";

const baseTaskSchema = z.object({
    title: z.string().trim().min(5, "Min 5 symbols").max(255, "Max 255 symbols"),
    description: z.string().trim().optional(),
    priorityId: z.number().int("Priority must be an integer").positive("Priority must be a positive number"),
    ownerIds: z.array(z.number().int().positive()).max(50).optional(),
    dueDate: z.iso.date("Invalid date").nullable().optional(),
});

export const createTaskSchema = baseTaskSchema;

export const updateTaskSchema = baseTaskSchema
    .extend({
        position: z.number().int("Position must be an integer").nonnegative("Position must be 0 or greater"),
    })
    .partial();

export const reorderTasksSchema = z.object({
    columns: z
        .array(
            z.object({
                columnId: z.number().int().positive(),
                taskIds: z.array(z.number().int().positive()),
            }),
        )
        .min(1)
        .max(2),
});
