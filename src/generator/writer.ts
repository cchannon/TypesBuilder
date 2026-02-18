import * as fs from "fs";
import * as path from "path";
import { format } from "prettier";
import { EmittedFile } from "./emitter";

/**
 * Write generated TypeScript files to disk, formatted with Prettier.
 * Optionally emits a barrel index.ts re-exporting all entities.
 */
export async function writeGeneratedFiles(
  files: EmittedFile[],
  outputDir: string,
  emitBarrel: boolean
): Promise<void> {
  const resolved = path.resolve(outputDir);

  // Ensure output directory exists
  fs.mkdirSync(resolved, { recursive: true });

  for (const file of files) {
    const filePath = path.join(resolved, `${file.name}.ts`);
    const formatted = await formatTS(file.content);
    fs.writeFileSync(filePath, formatted, "utf-8");
    console.log(`  ✓ ${filePath}`);
  }

  if (emitBarrel) {
    const barrelLines = files
      .map((f) => `export * from "./${f.name}";`)
      .sort()
      .join("\n");
    const barrelContent = `// Auto-generated barrel file\n${barrelLines}\n`;
    const barrelPath = path.join(resolved, "index.ts");
    const formatted = await formatTS(barrelContent);
    fs.writeFileSync(barrelPath, formatted, "utf-8");
    console.log(`  ✓ ${barrelPath}`);
  }
}

async function formatTS(source: string): Promise<string> {
  try {
    return await format(source, {
      parser: "typescript",
      singleQuote: false,
      trailingComma: "all",
      printWidth: 100,
    });
  } catch {
    // If formatting fails, return unformatted source
    return source;
  }
}
