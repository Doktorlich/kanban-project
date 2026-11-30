import { execSync } from "node:child_process";
import path from "node:path";
import { E2E_DATABASE_URL } from "./env";

// migrate reset стирает базу целиком, поэтому работаем только с базой, имя которой оканчивается на _e2e
const dbName = new URL(E2E_DATABASE_URL).pathname.slice(1);
if (!dbName.endsWith("_e2e")) {
    throw new Error(`Refusing to reset "${dbName}": e2e database name must end with _e2e`);
}

const apiDir = path.resolve(__dirname, "../apps/api");
// dotenv не перезаписывает уже заданные переменные, поэтому эта строка важнее значения из apps/api/.env
const env = { ...process.env, DATABASE_URL: E2E_DATABASE_URL };

function run(command: string) {
    console.log(`> ${command}`);
    execSync(command, { cwd: apiDir, env, stdio: "inherit" });
}

run("npx prisma migrate reset --force"); // пересоздаёт схему и применяет миграции
run("npx prisma db seed"); // справочник приоритетов и тестовые данные
