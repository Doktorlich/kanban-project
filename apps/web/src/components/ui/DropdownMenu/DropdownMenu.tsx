"use client";

import { useRef, useState } from "react";
import { MoreVertical } from "lucide-react";
import clsx from "clsx";
import classes from "./DropdownMenu.module.scss";
import useClickOutside from "@/hooks/useClickOutside";

export interface DropdownMenuItem {
    label: string;
    onClick: () => void;
    danger?: boolean;
}

interface DropdownMenuProps {
    items: DropdownMenuItem[];
    label: string; // подпись кнопки для скринридеров
    className?: string;
}

export default function DropdownMenu({ items, label, className }: DropdownMenuProps) {
    const [isOpen, setIsOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useClickOutside(ref, () => setIsOpen(false));

    return (
        <div
            className={clsx(classes["menu"], className)}
            ref={ref}
            onKeyDown={event => {
                if (event.key === "Escape") setIsOpen(false);
            }}
        >
            <button
                type="button"
                className={classes["menu__toggle"]}
                onClick={() => setIsOpen(!isOpen)}
                aria-label={label}
                aria-haspopup="menu"
                aria-expanded={isOpen}
            >
                <MoreVertical size={20} />
            </button>
            {isOpen && (
                <ul className={classes["menu__list"]} role="menu">
                    {items.map(item => (
                        <li key={item.label} role="none">
                            <button
                                type="button"
                                role="menuitem"
                                className={clsx(classes["menu__item"], item.danger && classes["menu__item--danger"])}
                                onClick={() => {
                                    setIsOpen(false);
                                    item.onClick();
                                }}
                            >
                                {item.label}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
