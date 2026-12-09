import { execSync } from "child_process";
import * as dotenv from "dotenv";
import { assertNotProduction } from "./lib/production-guard";

dotenv.config({ path: ".env.local" });
assertNotProduction("scripts/test-runner.ts");

console.log("Running all automated test suites...\n");

try {
  execSync("npx tsx scripts/test-phase2.ts", { stdio: "inherit" });
  execSync("npx tsx scripts/test-phase3.ts", { stdio: "inherit" });
  execSync("npx tsx scripts/test-phase4.ts", { stdio: "inherit" });
  execSync("npx tsx scripts/test-phase5.ts", { stdio: "inherit" });
  execSync("npx tsx scripts/test-phase6.ts", { stdio: "inherit" });
  execSync("npx tsx scripts/test-phase7.ts", { stdio: "inherit" });
  execSync("npx tsx scripts/test-phase8.ts", { stdio: "inherit" });
  execSync("npx tsx scripts/test-workspaces.ts", { stdio: "inherit" });
  execSync("npx tsx scripts/test-auto-remark.ts", { stdio: "inherit" });
  execSync("npx tsx scripts/test-parent-password-auth.ts", { stdio: "inherit" });
  console.log("\nAll test suites completed successfully!");
} catch (err: unknown) {
  console.error("Test runner encountered a failure:", err);
  process.exit(1);
}
