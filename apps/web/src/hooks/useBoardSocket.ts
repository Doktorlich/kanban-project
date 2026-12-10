import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { SOCKET_EVENTS } from "@myapp/shared-types";
import { columnKeys } from "@/lib/column";
import { connectSocket, disconnectSocket, socket } from "@/lib/socket";
import { taskKeys } from "@/lib/task";
import { commentKeys } from "@/lib/comment";
import { attachmentKeys } from "@/lib/attachment";
import { redirectToLogin, refreshSession } from "@/lib/session";

export default function useBoardSocket(boardId: number, isDragging: boolean) {
    const queryClient = useQueryClient();
    const isDraggingRef = useRef(isDragging);
    const hasPendingUpdateRef = useRef(false);

    useEffect(() => {
        isDraggingRef.current = isDragging;
        if (!isDragging && hasPendingUpdateRef.current) {
            hasPendingUpdateRef.current = false;
            queryClient.invalidateQueries({ queryKey: columnKeys.list(boardId) });
            queryClient.invalidateQueries({ queryKey: taskKeys.all });
            queryClient.invalidateQueries({ queryKey: commentKeys.all });
            queryClient.invalidateQueries({ queryKey: attachmentKeys.all });
        }
    }, [isDragging, boardId, queryClient]);

    useEffect(() => {
        let isActive = true;
        let retriedAfterRefresh = false;

        function handleBoardUpdate() {
            if (isDraggingRef.current) {
                hasPendingUpdateRef.current = true;
                return;
            }
            queryClient.invalidateQueries({ queryKey: columnKeys.list(boardId) });
            queryClient.invalidateQueries({ queryKey: taskKeys.all });
            queryClient.invalidateQueries({ queryKey: commentKeys.all });
            queryClient.invalidateQueries({ queryKey: attachmentKeys.all });
        }
        function joinBoard() {
            socket.emit(SOCKET_EVENTS.JOIN_BOARD, boardId, result => {
                if (!result.ok) console.warn("Failed to subscribe to the board updates", boardId);
            });
        }

        async function handleConnectError(error: Error) {
            console.warn("Socket connection error:", error.message);
            // Access-кука протухла: обновляем токены и подключаемся один раз заново
            if (error.message !== "Unauthorized" || retriedAfterRefresh) return;
            retriedAfterRefresh = true;
            const result = await refreshSession();
            if (!isActive) return;
            if (result === "ok") socket.connect();
            else if (result === "expired") redirectToLogin();
        }

        function resetRetry() {
            retriedAfterRefresh = false;
        }

        socket.on(SOCKET_EVENTS.TASKS_REORDERED, handleBoardUpdate);
        socket.on(SOCKET_EVENTS.BOARD_CHANGED, handleBoardUpdate);
        socket.on("connect", joinBoard);
        socket.on("connect", resetRetry);
        socket.on("connect_error", handleConnectError);

        connectSocket();
        if (socket.connected) joinBoard();

        return () => {
            isActive = false;
            socket.off(SOCKET_EVENTS.TASKS_REORDERED, handleBoardUpdate);
            socket.off(SOCKET_EVENTS.BOARD_CHANGED, handleBoardUpdate);
            socket.off("connect", joinBoard);
            socket.off("connect", resetRetry);
            socket.off("connect_error", handleConnectError);
            disconnectSocket();
        };
    }, [boardId, queryClient]);
}
