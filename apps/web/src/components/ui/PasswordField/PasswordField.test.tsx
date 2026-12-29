import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import PasswordField from "./PasswordField";

function renderField(props: Partial<React.ComponentProps<typeof PasswordField>> = {}) {
    render(
        <PasswordField id="password" {...props}>
            Password
        </PasswordField>,
    );
    return screen.getByLabelText("Password");
}

describe("PasswordField", () => {
    it("hides the password by default", () => {
        const input = renderField();

        expect(input).toHaveAttribute("type", "password");
        expect(screen.getByRole("button", { name: "Show password" })).toHaveAttribute("aria-pressed", "false");
    });

    it("shows and hides the password by the toggle button", () => {
        const input = renderField();

        fireEvent.click(screen.getByRole("button", { name: "Show password" }));
        expect(input).toHaveAttribute("type", "text");
        expect(screen.getByRole("button", { name: "Hide password" })).toHaveAttribute("aria-pressed", "true");

        fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
        expect(input).toHaveAttribute("type", "password");
    });

    it("keeps the typed value when the visibility changes", () => {
        const input = renderField();

        fireEvent.change(input, { target: { value: "secret123" } });
        fireEvent.click(screen.getByRole("button", { name: "Show password" }));

        expect(input).toHaveValue("secret123");
    });

    it("warns when Caps Lock is on and hides the warning when it is off", () => {
        const input = renderField();

        fireEvent.keyDown(input, { key: "A", modifierCapsLock: true });
        expect(screen.getByText("Caps Lock is on")).toBeInTheDocument();

        fireEvent.keyUp(input, { key: "a", modifierCapsLock: false });
        expect(screen.queryByText("Caps Lock is on")).not.toBeInTheDocument();
    });

    it("hides the Caps Lock warning when the field loses focus", () => {
        const input = renderField();

        fireEvent.keyDown(input, { key: "A", modifierCapsLock: true });
        fireEvent.blur(input);

        expect(screen.queryByText("Caps Lock is on")).not.toBeInTheDocument();
    });

    it("still calls the handlers passed from outside (react-hook-form)", () => {
        const onBlur = vi.fn();
        const onKeyDown = vi.fn();
        const input = renderField({ onBlur, onKeyDown });

        fireEvent.keyDown(input, { key: "a" });
        fireEvent.blur(input);

        expect(onKeyDown).toHaveBeenCalledTimes(1);
        expect(onBlur).toHaveBeenCalledTimes(1);
    });
});
