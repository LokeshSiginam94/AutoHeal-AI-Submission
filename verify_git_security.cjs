
const fs = require("fs");
const path = require("path");
const cp = require("child_process");

const ROOT = __dirname;

let failures = 0;
let pending = 0;

console.log("==========================================");
console.log("AUTOHEAL GIT SECURITY AUDIT");
console.log("==========================================");

function git(args, cwd) {
  return cp.execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"]
  }).trim();
}

function sensitive(file) {
  const normalized = file.replace(/\\/g, "/");
  const name = path.basename(normalized);

  const safeTemplates = [
    ".env.example",
    ".env.production.example",
    ".env.hosted.example"
  ];

  if (safeTemplates.includes(name)) {
    return false;
  }

  return (
    /^\.env(?:\.|$)/i.test(name) ||
    /\.(pem|key|p12|pfx|jks|keystore|bak|backup)$/i.test(name) ||
    /(^|\/)(node_modules|\.venv|\.next|\.vercel)(\/|$)/i.test(normalized) ||
    /^(credentials|service-account)\.json$/i.test(name)
  );
}

if (fs.existsSync(path.join(ROOT, ".gitignore"))) {
  console.log("[PASS] Master .gitignore exists");
} else {
  console.log("[FAIL] Master .gitignore missing");
  failures++;
}

const visited = new Set();

for (const directory of [
  ROOT,
  path.join(ROOT, "backend"),
  path.join(ROOT, "customer"),
  path.join(ROOT, "admin")
]) {
  console.log("\nChecking:", directory);

  let repo;

  try {
    repo = git(
      ["rev-parse", "--show-toplevel"],
      directory
    );
  } catch {
    console.log("[PENDING] Git repository unavailable");
    pending++;
    continue;
  }

  if (visited.has(repo)) {
    console.log("[SKIP] Repository already checked");
    continue;
  }

  visited.add(repo);

  try {
    const tracked = git(
      ["ls-files", "-z"],
      repo
    ).split("\0").filter(Boolean);

    const unsafe = tracked.filter(sensitive);

    if (unsafe.length === 0) {
      console.log(
        "[PASS] No matching sensitive tracked paths"
      );
    } else {
      for (const file of unsafe) {
        console.log("[FAIL] Sensitive tracked path:", file);
        failures++;
      }
    }

    const candidates = [
      ".env",
      ".env.local",
      ".env.production",
      "backend/.env",
      "customer/.env",
      "admin/.env.local"
    ];

    for (const file of candidates) {
      if (!fs.existsSync(path.join(repo, file))) {
        continue;
      }

      try {
        git(["check-ignore", "-q", "--", file], repo);

        console.log("[PASS] Ignored:", file);
      } catch {
        console.log("[FAIL] Not ignored:", file);
        failures++;
      }
    }

  } catch {
    console.log("[FAIL] Repository audit failed");
    failures++;
  }
}

console.log("\n==========================================");
console.log("GIT SECURITY AUDIT SUMMARY");
console.log("==========================================");
console.log("Repositories checked:", visited.size);
console.log("Security failures:", failures);
console.log("Pending repository checks:", pending);
console.log("Credential values printed: NO");
console.log("Files deleted: NO");
console.log("Git commits created: NO");
console.log("Files uploaded: NO");
console.log("Servers started: NO");

console.log(
  "Audit result:",
  failures > 0
    ? "REVIEW REQUIRED"
    : pending > 0
      ? "PARTIAL - GIT SETUP PENDING"
      : "PASS"
);

process.exitCode = failures > 0 ? 1 : 0;
