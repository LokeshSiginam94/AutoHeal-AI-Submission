import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

const DIRECTORIES = ["app", "src"];

const BACKUP_DIRECTORY = path.join(
  ROOT,
  "backup",
  "scrollbar-fix"
);

let scannedFiles = 0;
let updatedFiles = 0;
let updatedIndicators = 0;

const changedFiles = [];

function processFile(filePath) {
  if (!filePath.endsWith(".tsx")) {
    return;
  }

  scannedFiles++;

  const original = fs.readFileSync(
    filePath,
    "utf8"
  );

  const pattern =
    /showsVerticalScrollIndicator\s*=\s*\{\s*false\s*\}/g;

  const matches = original.match(pattern);

  if (!matches) {
    return;
  }

  const updated = original.replace(
    pattern,
    "showsVerticalScrollIndicator={true}"
  );

  const relativePath = path.relative(
    ROOT,
    filePath
  );

  const backupPath = path.join(
    BACKUP_DIRECTORY,
    relativePath
  );

  fs.mkdirSync(
    path.dirname(backupPath),
    { recursive: true }
  );

  if (!fs.existsSync(backupPath)) {
    fs.writeFileSync(
      backupPath,
      original,
      "utf8"
    );
  }

  fs.writeFileSync(
    filePath,
    updated,
    "utf8"
  );

  updatedFiles++;
  updatedIndicators += matches.length;

  changedFiles.push(relativePath);

  console.log(
    `[FIXED] ${relativePath}`
  );
}

function scanDirectory(directory) {
  if (!fs.existsSync(directory)) {
    return;
  }

  const entries = fs.readdirSync(
    directory,
    { withFileTypes: true }
  );

  for (const entry of entries) {
    const fullPath = path.join(
      directory,
      entry.name
    );

    if (entry.isDirectory()) {
      scanDirectory(fullPath);
    } else if (entry.isFile()) {
      processFile(fullPath);
    }
  }
}

console.log("");
console.log("======================================");
console.log(" AUTOHEAL AI - SCROLLBAR FIX");
console.log("======================================");
console.log("");

for (const directory of DIRECTORIES) {
  scanDirectory(
    path.join(ROOT, directory)
  );
}

console.log("");
console.log("======================================");
console.log(" SCROLLBAR UPDATE COMPLETE");
console.log("======================================");

console.log(
  `Files scanned       : ${scannedFiles}`
);

console.log(
  `Files updated       : ${updatedFiles}`
);

console.log(
  `Scrollbars enabled  : ${updatedIndicators}`
);

console.log(
  `Backups saved       : ${BACKUP_DIRECTORY}`
);

console.log("");

if (changedFiles.length > 0) {
  console.log("Updated files:");

  for (const file of changedFiles) {
    console.log(` - ${file}`);
  }
} else {
  console.log(
    "No disabled vertical indicators found."
  );
}

console.log("");
console.log("Product images unchanged.");
console.log("Business logic unchanged.");
console.log("Page layouts unchanged.");
console.log("");
console.log("Run: npx tsc --noEmit");
console.log("======================================");