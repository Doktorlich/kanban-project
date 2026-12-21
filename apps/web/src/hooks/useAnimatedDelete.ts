import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import clsx from "clsx";
import classes from "@/styles/removal.module.scss";

// Должно совпадать с длительностью transition в styles/removal.module.scss
const REMOVE_ANIMATION_MS = 250;

interface UseAnimatedDeleteOptions {
    mutationFn: () => Promise<unknown>;
    onRemoved: () => void;
}

export default function useAnimatedDelete({ mutationFn, onRemoved }: UseAnimatedDeleteOptions) {
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [isRemoving, setIsRemoving] = useState(false);

    const mutation = useMutation({
        mutationFn,
        onSuccess: () => {
            setIsRemoving(true); // запускает анимацию исчезновения
            // Список обновляем уже после анимации, иначе элемент пропадёт рывком
            setTimeout(onRemoved, REMOVE_ANIMATION_MS);
        },
        onError: () => setIsConfirmOpen(true), // вернули окно, чтобы показать ошибку
    });

    function openConfirm() {
        mutation.reset(); // сбрасываем ошибку прошлой попытки
        setIsConfirmOpen(true);
    }

    function confirm() {
        setIsConfirmOpen(false);
        mutation.mutate();
    }

    return {
        isConfirmOpen,
        openConfirm,
        closeConfirm: () => setIsConfirmOpen(false),
        confirm,
        errorMessage: mutation.error?.message,
        removalClassName: clsx(mutation.isPending && classes.deleting, isRemoving && classes.removed),
    };
}
