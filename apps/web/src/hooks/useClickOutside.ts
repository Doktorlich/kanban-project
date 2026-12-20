import { RefObject, useEffect } from "react";

export default function useClickOutside(ref: RefObject<HTMLElement | null>, onOutsideClick: () => void) {
    useEffect(() => {
        function handleClickOutside(event: PointerEvent) {
            const target = event.target as Node;
            if (!ref.current?.contains(target)) {
                onOutsideClick();
            }
        }
        document.addEventListener("pointerdown", handleClickOutside);
        return () => document.removeEventListener("pointerdown", handleClickOutside);
    }, [onOutsideClick, ref]);
}
