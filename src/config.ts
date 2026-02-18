import * as fs from "fs";
import * as path from "path";
import { config as loadDotEnv } from "dotenv";
import { parse as parseYaml } from "yaml";

// Load .env file into process.env (no-op if file doesn't exist)
loadDotEnv();

export interface AuthConfig {
  tenantId: string;
  clientId: string;
  /** Read from env var DATAVERSE_CLIENT_SECRET if not set */
  clientSecret?: string;
}

export interface OutputConfig {
  /** Directory to write generated files into */
  dir: string;
  /** Whether to emit an index.ts barrel file (default true) */
  barrel: boolean;
}

export interface AppConfig {
  dataverse: {
    url: string;
    auth: AuthConfig;
  };
  output: OutputConfig;
  /** Logical names of entities to generate types for */
  entities: string[];
}

/**
 * Load and validate the YAML config file.
 */
export function loadConfig(configPath: string): AppConfig {
  const resolved = path.resolve(configPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Config file not found: ${resolved}`);
  }

  const raw = fs.readFileSync(resolved, "utf-8");
  const parsed = parseYaml(raw) as Partial<AppConfig>;

  // Validate required fields
  if (!parsed.dataverse?.url) {
    throw new Error("Config: dataverse.url is required");
  }
  if (!parsed.dataverse?.auth?.tenantId) {
    throw new Error("Config: dataverse.auth.tenantId is required");
  }
  if (!parsed.dataverse?.auth?.clientId) {
    throw new Error("Config: dataverse.auth.clientId is required");
  }
  if (!parsed.entities || parsed.entities.length === 0) {
    throw new Error("Config: at least one entity must be specified");
  }

  // Resolve client secret from env if not in config
  const clientSecret =
    parsed.dataverse.auth.clientSecret ||
    process.env.DATAVERSE_CLIENT_SECRET;

  if (!clientSecret) {
    throw new Error(
      "Config: dataverse.auth.clientSecret is required (set in config or DATAVERSE_CLIENT_SECRET env var)"
    );
  }

  // Normalize Dataverse URL (strip trailing slash)
  const url = parsed.dataverse.url.replace(/\/+$/, "");

  return {
    dataverse: {
      url,
      auth: {
        tenantId: parsed.dataverse.auth.tenantId,
        clientId: parsed.dataverse.auth.clientId,
        clientSecret,
      },
    },
    output: {
      dir: parsed.output?.dir ?? "./generated",
      barrel: parsed.output?.barrel ?? true,
    },
    entities: parsed.entities.map((e) => e.toLowerCase()),
  };
}
