
const fs = require("fs");
const path = require("path");
const cp = require("child_process");

const ROOT = __dirname;

let passed = 0;
let failed = 0;

console.log("==========================================");
console.log("AUTOHEAL AI 3.0 - PROJECT VERIFICATION");
console.log("==========================================");

function check(name, condition) {
  if (condition) {
    passed++;
    console.log("[PASS]", name);
  } else {
    failed++;
    console.log("[FAIL]", name);
  }
}

const groups = {
  "BACKEND": [
    "backend/app/main.py",
    "backend/app/core/config.py",
    "backend/requirements.txt",
    "backend/run_recovery_worker.py",
    "backend/start_worker.bat",
    "backend/Dockerfile",
    "backend/.dockerignore",
    "backend/start_hosted_worker.sh",
    "backend/.env.hosted.example",
    "backend/.venv/Scripts/python.exe"
  ],

  "RECOVERY ENGINE": [
    "backend/app/services/recovery/worker.py",
    "backend/app/services/recovery/orchestrator.py",
    "backend/app/services/recovery/diagnosis_agent.py",
    "backend/app/services/recovery/local_ai.py"
  ],

  "BACKEND API MODULES": [
    "backend/app/api/v1/endpoints/orders.py",
    "backend/app/api/v1/endpoints/customer_recovery.py",
    "backend/app/api/v1/endpoints/passports.py",
    "backend/app/api/v1/endpoints/monitoring.py",
    "backend/app/api/v1/endpoints/chaos.py"
  ],

  "CUSTOMER APPLICATION": [
    "customer/package.json",
    "customer/package-lock.json",
    "customer/vercel.json",
    "customer/.env.production.example",
    "customer/app/cart.tsx",
    "customer/app/checkout/index.tsx",
    "customer/app/orders.tsx",
    "customer/app/recovery-passports.tsx",
    "customer/src/services/api/checkoutService.ts",
    "customer/src/services/api/orderService.ts",
    "customer/src/services/api/passportService.ts"
  ],

  "ADMIN COMMAND CENTER": [
    "admin/package.json",
    "admin/package-lock.json",
    "admin/next.config.ts",
    "admin/vercel.json",
    "admin/.env.production.example",
    "admin/src/app/page.tsx",
    "admin/src/lib/admin-api.ts",
    "admin/src/components/command-center.tsx",
    "admin/src/components/live-monitoring.tsx",
    "admin/src/components/chaos-lab.tsx",
    "admin/src/components/system-settings.tsx"
  ]
};

for (const [group, files] of Object.entries(groups)) {
  console.log("\n--- " + group + " ---");

  for (const file of files) {
    check(
      file,
      fs.existsSync(path.join(ROOT, file))
    );
  }
}

console.log("\n--- DEPLOYMENT JSON ---");

for (const file of [
  "customer/package.json",
  "customer/vercel.json",
  "admin/package.json",
  "admin/vercel.json"
]) {
  try {
    JSON.parse(
      fs.readFileSync(
        path.join(ROOT, file),
        "utf8"
      )
    );

    check(file + " valid JSON", true);
  } catch {
    check(file + " valid JSON", false);
  }
}

console.log("\n--- BACKEND SAFETY ---");

try {
  const env = fs.readFileSync(
    path.join(ROOT, "backend/.env"),
    "utf8"
  );

  function readFlag(name) {
    const pattern = new RegExp(
      "^\\s*" + name +
      "\\s*=\\s*([^\\r\\n#]+)",
      "gm"
    );

    const matches = [...env.matchAll(pattern)];

    if (matches.length !== 1) {
      return null;
    }

    return matches[0][1]
      .trim()
      .replace(/^["']|["']$/g, "")
      .toLowerCase();
  }

  check(
    "Demo mode enabled",
    readFlag("ENABLE_DEMO_MODE") === "true"
  );

  check(
    "Real payments disabled",
    readFlag("ENABLE_REAL_PAYMENTS") === "false"
  );

  check(
    "Local Chaos Engine enabled",
    readFlag("ENABLE_CHAOS_ENGINE") === "true"
  );

} catch {
  check("Backend environment readable", false);
}

console.log("\n--- PYTHON SYNTAX ---");

try {
  cp.execFileSync(
    path.join(
      ROOT,
      "backend/.venv/Scripts/python.exe"
    ),
    [
      "-m",
      "compileall",
      "-q",
      "app",
      "run_recovery_worker.py"
    ],
    {
      cwd: path.join(ROOT, "backend"),
      stdio: "inherit"
    }
  );

  check("Backend Python compilation", true);

} catch {
  check("Backend Python compilation", false);
}

console.log("\n==========================================");
console.log("PROJECT VERIFICATION SUMMARY");
console.log("==========================================");

console.log("Checks passed:", passed);
console.log("Checks failed:", failed);
console.log("Total checks:", passed + failed);

console.log("Backend started: NO");
console.log("Customer server started: NO");
console.log("Admin server started: NO");
console.log("Ollama started: NO");
console.log("Database requests: NO");
console.log("Payments created: NO");

console.log(
  "Offline verification:",
  failed === 0 ? "PASS" : "REVIEW REQUIRED"
);

console.log("==========================================");

process.exitCode = failed === 0 ? 0 : 1;
