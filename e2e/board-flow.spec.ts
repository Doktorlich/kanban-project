import { expect, test, type Locator, type Page } from "@playwright/test";

const PASSWORD = "Passw0rd!e2e";

// Перетаскивание мышью: датчик dnd-kit включается после сдвига на 8 px, поэтому сначала небольшое движение
async function dragTo(page: Page, source: Locator, target: Locator) {
    const from = await source.boundingBox();
    const to = await target.boundingBox();
    if (!from || !to) throw new Error("Drag source or target is not visible");

    const startX = from.x + from.width / 2;
    const startY = from.y + from.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 12, startY + 12, { steps: 5 });
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 20 });
    await page.mouse.up();
}

test("user registers, creates a task and moves it to another column", async ({ page }) => {
    // Уникальные данные на каждый прогон: пользователь с таким email не должен существовать
    const id = Date.now();
    const email = `e2e.${id}@example.com`;
    const username = `e2euser${id}`;
    const workspaceName = `Workspace ${id}`;
    const boardName = `Board ${id}`;
    const taskTitle = `Write e2e tests ${id}`;

    const columns = page.getByTestId("column");

    await test.step("register", async () => {
        await page.goto("/register");
        await page.getByLabel("Email address").fill(email);
        await page.getByLabel("First Name").fill("Ann");
        await page.getByLabel("Last Name").fill("Lee");
        await page.getByLabel("Username").fill(username);
        // exact: true, иначе подпись "Confirm password" тоже подходит под "Password"
        await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
        await page.getByLabel("Confirm password").fill(PASSWORD);
        await page.getByRole("checkbox").check();
        await page.getByRole("button", { name: "Create Account" }).click();

        await expect(page).toHaveURL(/\/login$/);
    });

    await test.step("log in", async () => {
        await page.getByLabel("Email address").fill(email);
        await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
        await page.getByRole("button", { name: /login/i }).click();

        await expect(page).toHaveURL(/\/workspaces$/);
    });

    await test.step("create a workspace and open it", async () => {
        await page.getByRole("button", { name: "+ New workspace" }).click();
        const dialog = page.getByRole("dialog");
        await dialog.getByRole("textbox").fill(workspaceName);
        await dialog.getByRole("button", { name: "Create", exact: true }).click();
        await expect(dialog).toBeHidden();

        await page.getByRole("link", { name: workspaceName }).click();
        await expect(page).toHaveURL(/\/workspaces\/\d+$/);
    });

    await test.step("create a board and open it", async () => {
        await page.getByRole("button", { name: "+ New board" }).click();
        const dialog = page.getByRole("dialog");
        await dialog.getByRole("textbox").fill(boardName);
        await dialog.getByRole("button", { name: "Create", exact: true }).click();
        await expect(dialog).toBeHidden();

        await page.getByRole("link", { name: boardName }).click();
        await expect(page).toHaveURL(/\/boards\/\d+$/);
    });

    await test.step("create two columns", async () => {
        const addColumn = page.getByRole("button", { name: "Add New Column" });
        await addColumn.click();
        await expect(columns).toHaveCount(1);
        await addColumn.click();
        await expect(columns).toHaveCount(2);
    });

    await test.step("create a task in the first column", async () => {
        await columns.first().getByRole("button", { name: "Add task" }).click();
        const dialog = page.getByRole("dialog");
        await dialog.getByLabel("Write name title task").fill(taskTitle);
        // индекс 0 это заглушка "Select priority", поэтому берём первый настоящий приоритет
        await dialog.locator("#priorityId").selectOption({ index: 1 });
        await dialog.getByRole("button", { name: "Create", exact: true }).click();
        await expect(dialog).toBeHidden();

        await expect(columns.first().getByTestId("task-card")).toContainText(taskTitle);
    });

    await test.step("move the task to the second column", async () => {
        const reorderResponse = page.waitForResponse(
            response => response.url().includes("/tasks/reorder") && response.request().method() === "PATCH",
        );

        await dragTo(page, page.getByRole("button", { name: "Drag task" }), columns.nth(1));

        // сервер принял перенос
        expect((await reorderResponse).status()).toBe(204);
        await expect(columns.nth(1).getByTestId("task-card")).toContainText(taskTitle);
        await expect(columns.first().getByTestId("task-card")).toHaveCount(0);
    });

    await test.step("the move survives a page reload", async () => {
        await page.reload();

        await expect(columns).toHaveCount(2);
        await expect(columns.nth(1).getByTestId("task-card")).toContainText(taskTitle);
    });

    await test.step("log out", async () => {
        await page.getByRole("button", { name: "Log out" }).click();
        await expect(page).toHaveURL(/\/login$/);

        // после выхода защищённые страницы недоступны
        await page.goto("/workspaces");
        await expect(page).toHaveURL(/\/login/);
    });
});
