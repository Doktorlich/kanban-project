// ./index.ts
import "dotenv/config";
import type {} from "./types/express.d.ts";
import { createServer } from "http";
import { initSocketServer } from "./socket";
import express, { type Response, type Request } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { authRouter } from "./modules/auth/auth.routes";
import { workspaceRouter } from "./modules/workspace/workspace.routes";
import { boardRouter } from "./modules/board/board.routes";
import { columnRouter } from "./modules/column/column.routes";
import { taskDetailRouter, taskRouter } from "./modules/task/task.routes";
import { priorityRouter } from "./modules/priority/priority.routes";
import { commentRouter } from "./modules/comment/comment.routes";
import { attachmentRouter } from "./modules/attachment/attachment.routes";
import { CLIENT_URL, PORT } from "./lib/config";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware";
import { validateIdParams } from "./middleware/id-params.middleware";

const app = express();

app.use(
    cors({
        origin: CLIENT_URL,
        credentials: true,
        allowedHeaders: ["Content-Type", "X-Socket-Id"],
    }),
);

app.use(express.json());
app.use(cookieParser());
// Параметры из путей монтирования ниже (workspaceId, boardId, columnId, taskId) проверяем здесь,
// остальные проверяет каждый роутер сам: param-обработчики вложенным роутерам не передаются.
validateIdParams(app, "workspaceId", "boardId", "columnId", "taskId");
app.use("/auth", authRouter);
app.use("/priorities", priorityRouter);
app.use("/workspaces", workspaceRouter);
app.use("/workspaces/:workspaceId/boards", boardRouter);
app.use("/workspaces/:workspaceId/boards/:boardId/columns", columnRouter);
app.use("/workspaces/:workspaceId/boards/:boardId/columns/:columnId/tasks", taskRouter);
app.use("/workspaces/:workspaceId/boards/:boardId/tasks", taskDetailRouter);
app.use("/workspaces/:workspaceId/boards/:boardId/tasks/:taskId/comments", commentRouter);
app.use("/workspaces/:workspaceId/boards/:boardId/tasks/:taskId/attachments", attachmentRouter);
app.get("/", (req: Request, res: Response) => {
    res.send("Hello World!");
});
app.use(notFoundHandler);
app.use(errorHandler);

const httpServer = createServer(app);
initSocketServer(httpServer);

httpServer.on("error", error => {
    console.log("Failed running server", error.message);
});

httpServer.listen(PORT, () => {
    console.log("Server is running");
});
