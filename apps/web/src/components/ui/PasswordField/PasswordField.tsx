"use client";

import { ComponentPropsWithoutRef, KeyboardEvent, ReactNode, Ref, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import clsx from "clsx";
import Input from "@/components/ui/Input/Input";
import classes from "./PasswordField.module.scss";

interface PasswordFieldProps extends Omit<ComponentPropsWithoutRef<"input">, "type"> {
    children: ReactNode; // подпись поля
    labelClassName?: string;
    ref?: Ref<HTMLInputElement>;
}

export default function PasswordField({
    children,
    labelClassName,
    className,
    ref,
    onKeyDown,
    onKeyUp,
    onBlur,
    ...props
}: PasswordFieldProps) {
    const [isVisible, setIsVisible] = useState(false);
    const [isCapsLockOn, setIsCapsLockOn] = useState(false);

    function updateCapsLock(event: KeyboardEvent<HTMLInputElement>) {
        setIsCapsLockOn(event.getModifierState("CapsLock"));
    }

    return (
        <div className={clsx(classes["password-field"], labelClassName)}>
            <label htmlFor={props.id}>{children}</label>
            <div className={classes["password-field__control"]}>
                <Input
                    ref={ref}
                    type={isVisible ? "text" : "password"}
                    className={clsx(classes["password-field__input"], className)}
                    onKeyDown={event => {
                        updateCapsLock(event);
                        onKeyDown?.(event);
                    }}
                    onKeyUp={event => {
                        updateCapsLock(event);
                        onKeyUp?.(event);
                    }}
                    onBlur={event => {
                        setIsCapsLockOn(false);
                        onBlur?.(event);
                    }}
                    {...props}
                />
                <button
                    type="button"
                    className={classes["password-field__toggle"]}
                    onClick={() => setIsVisible(!isVisible)}
                    aria-label={isVisible ? "Hide password" : "Show password"}
                    aria-pressed={isVisible}
                >
                    {isVisible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
            </div>
            {isCapsLockOn && (
                <p className={classes["password-field__hint"]} role="status">
                    Caps Lock is on
                </p>
            )}
        </div>
    );
}
