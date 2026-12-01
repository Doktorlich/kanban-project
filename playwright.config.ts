import { defineConfig, devices } from "@playwright/test";
import { E2E_DATABASE_URL } from "./e2e/env";

export default defineConfig({
    testDir: "./e2e",
    timeout: 120_000,
    expect: { timeout: 15_000 },
    fullyParallel: false,
    workers: 1,
    retries: 0,
    reporter: [["list"], ["html", { open: "never" }]],
    use: {
        baseURL: "http://localhost:3000",
        trace: "retain-on-failure",
        video: "on",
    },
    projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
    webServer: [
        {
            command: "npm run server",
            url: "http://localhost:8080",
            env: { DATABASE_URL: E2E_DATABASE_URL },
            reuseExistingServer: false,
            timeout: 60_000,
        },
        {
            command: "npm run client",
            url: "http://localhost:3000/login",
            reuseExistingServer: false,
            timeout: 180_000,
        },
    ],
});
