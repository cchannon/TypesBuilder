#!/usr/bin/env node

import { Command } from "commander";
import { loadConfig } from "./config";
import { acquireToken } from "./auth";
import { MetadataClient, EntityDefinitionBundle } from "./metadata/client";
import { emitAll } from "./generator/emitter";
import { writeGeneratedFiles } from "./generator/writer";

const program = new Command();

program
  .name("typesbuilder")
  .description(
    "Generate TypeScript types from Dataverse Web API entity metadata"
  )
  .version("1.0.0");

program
  .command("generate")
  .description("Generate TypeScript type files for configured entities")
  .option(
    "-c, --config <path>",
    "Path to config file",
    "typesbuilder.config.yaml"
  )
  .option("-o, --output <dir>", "Override output directory from config")
  .action(async (opts) => {
    try {
      // 1. Load config
      console.log(`Loading config from ${opts.config}...`);
      const config = loadConfig(opts.config);
      const outputDir = opts.output ?? config.output.dir;

      console.log(`Dataverse URL: ${config.dataverse.url}`);
      console.log(`Entities: ${config.entities.join(", ")}`);
      console.log(`Output: ${outputDir}`);
      console.log();

      // 2. Authenticate
      console.log("Authenticating...");
      const token = await acquireToken(
        config.dataverse.auth,
        config.dataverse.url
      );
      console.log("Authentication successful.\n");

      // 3. Fetch metadata for all entities
      const client = new MetadataClient(config.dataverse.url, token);
      const bundles = new Map<string, EntityDefinitionBundle>();

      for (const entityName of config.entities) {
        console.log(`Fetching metadata for "${entityName}"...`);
        try {
          const bundle = await client.getEntityBundle(entityName);
          bundles.set(entityName, bundle);
          const attrCount = bundle.attributes.length;
          const relCount =
            bundle.oneToManyRelationships.length +
            bundle.manyToOneRelationships.length +
            bundle.manyToManyRelationships.length;
          console.log(
            `  → ${attrCount} attributes, ${relCount} relationships`
          );
        } catch (err: any) {
          const status = err?.response?.status;
          const message = err?.response?.data?.error?.message ?? err.message;
          console.error(
            `  ✗ Failed to fetch "${entityName}" (HTTP ${status ?? "?"}): ${message}`
          );
          console.error(`    Skipping this entity.\n`);
        }
      }

      if (bundles.size === 0) {
        console.error("No entity metadata was fetched. Exiting.");
        process.exit(1);
      }

      // 4. Generate TypeScript
      console.log("\nGenerating TypeScript types...");
      const configuredEntities = new Set(config.entities);
      const files = emitAll(bundles, configuredEntities);

      // 5. Write files
      console.log("Writing files...");
      await writeGeneratedFiles(files, outputDir, config.output.barrel);

      console.log(
        `\nDone! Generated ${files.length} entity type file(s) in ${outputDir}`
      );
    } catch (err: any) {
      console.error(`Error: ${err.message}`);
      process.exit(1);
    }
  });

program.parse();
