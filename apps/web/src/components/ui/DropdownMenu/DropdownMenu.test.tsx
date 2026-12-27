import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import DropdownMenu from "./DropdownMenu";

function renderMenu() {
    const onRename = vi.fn();
    const onDelete = vi.fn();
    render(
        <div>
            <DropdownMenu
                label="Column actions"
                items={[
                    { label: "Rename", onClick: onRename },
                    { label: "Delete", onClick: onDelete, danger: true },
                ]}
            />
            <p>outside</p>
        </div>,
    );
    return { onRename, onDelete };
}

describe("DropdownMenu", () => {
    it("is closed by default", () => {
        renderMenu();

        expect(screen.getByRole("button", { name: "Column actions" })).toHaveAttribute("aria-expanded", "false");
        expect(screen.queryByRole("menuitem")).not.toBeInTheDocument();
    });

    it("opens by click on the toggle and shows all items", () => {
        renderMenu();

        fireEvent.click(screen.getByRole("button", { name: "Column actions" }));

        expect(screen.getByRole("button", { name: "Column actions" })).toHaveAttribute("aria-expanded", "true");
        expect(screen.getAllByRole("menuitem").map(item => item.textContent)).toEqual(["Rename", "Delete"]);
    });

    it("calls the handler of the chosen item and closes", () => {
        const { onRename, onDelete } = renderMenu();

        fireEvent.click(screen.getByRole("button", { name: "Column actions" }));
        fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));

        expect(onDelete).toHaveBeenCalledTimes(1);
        expect(onRename).not.toHaveBeenCalled();
        expect(screen.queryByRole("menuitem")).not.toBeInTheDocument();
    });

    it("closes by a click outside", () => {
        renderMenu();

        fireEvent.click(screen.getByRole("button", { name: "Column actions" }));
        fireEvent.mouseDown(screen.getByText("outside"));

        expect(screen.queryByRole("menuitem")).not.toBeInTheDocument();
    });

    it("closes by the Escape key", () => {
        renderMenu();

        fireEvent.click(screen.getByRole("button", { name: "Column actions" }));
        fireEvent.keyDown(screen.getByRole("menuitem", { name: "Rename" }), { key: "Escape" });

        expect(screen.queryByRole("menuitem")).not.toBeInTheDocument();
    });
});
