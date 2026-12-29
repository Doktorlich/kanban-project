import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    loginUser: vi.fn(),
}));

// Роутер и запрос логина подменяем: тестируем форму, а не навигацию и сеть
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: mocks.push }),
}));
vi.mock("@/lib/auth", () => ({
    loginUser: mocks.loginUser,
}));

import LoginPage from "./page";

// Форма использует useMutation, поэтому ей нужен QueryClientProvider
function renderLoginPage() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <LoginPage />
        </QueryClientProvider>,
    );
}

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>, email: string, password: string) {
    if (email) await user.type(screen.getByLabelText("Email address"), email);
    if (password) await user.type(screen.getByLabelText("Password"), password);
    await user.click(screen.getByRole("button", { name: /login/i }));
}

describe("LoginPage", () => {
    beforeEach(() => {
        vi.resetAllMocks();
    });

    it("shows validation errors for an empty form and does not send a request", async () => {
        const user = userEvent.setup();
        renderLoginPage();

        await fillAndSubmit(user, "", "");

        expect(await screen.findByText("Invalid email address")).toBeInTheDocument();
        expect(screen.getByText("Password is required")).toBeInTheDocument();
        expect(mocks.loginUser).not.toHaveBeenCalled();
    });

    it("shows an error for an invalid email", async () => {
        const user = userEvent.setup();
        renderLoginPage();

        // "user@localhost" проходит встроенную проверку type="email" в браузере, но не схему zod (нет домена верхнего уровня)
        await fillAndSubmit(user, "user@localhost", "secret123");

        expect(await screen.findByText("Invalid email address")).toBeInTheDocument();
        expect(mocks.loginUser).not.toHaveBeenCalled();
    });

    it("shows the server error message when the login fails", async () => {
        mocks.loginUser.mockRejectedValue(new Error("Invalid credentials"));
        const user = userEvent.setup();
        renderLoginPage();

        await fillAndSubmit(user, "user@example.com", "secret123");

        expect(await screen.findByText("Invalid credentials")).toBeInTheDocument();
        expect(mocks.push).not.toHaveBeenCalled();
    });

    it("sends the credentials and redirects to workspaces on success", async () => {
        mocks.loginUser.mockResolvedValue(undefined);
        const user = userEvent.setup();
        renderLoginPage();

        await fillAndSubmit(user, "user@example.com", "secret123");

        await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/workspaces"));
        // useMutation может передать в mutationFn второй аргумент, поэтому смотрим только на первый
        expect(mocks.loginUser.mock.calls[0][0]).toEqual({ email: "user@example.com", password: "secret123" });
    });

    it("disables the submit button while the request is in progress", async () => {
        mocks.loginUser.mockReturnValue(new Promise(() => {})); // запрос, который никогда не завершается
        const user = userEvent.setup();
        renderLoginPage();

        await fillAndSubmit(user, "user@example.com", "secret123");

        await waitFor(() => expect(screen.getByRole("button", { name: /login/i })).toBeDisabled());
    });

    it("clears the password but keeps the email after a failed login", async () => {
        mocks.loginUser.mockRejectedValue(new Error("Invalid email or password"));
        const user = userEvent.setup();
        renderLoginPage();

        await fillAndSubmit(user, "user@example.com", "secret123");

        expect(await screen.findByText("Invalid email or password")).toBeInTheDocument();
        await waitFor(() => expect(screen.getByLabelText("Password")).toHaveValue(""));
        expect(screen.getByLabelText("Email address")).toHaveValue("user@example.com");
        expect(screen.getByLabelText("Password")).toHaveFocus();
    });
});
