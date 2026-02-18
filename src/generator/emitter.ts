import { EntityDefinitionBundle } from "../metadata/client";
import {
  AttributeMetadata,
  OptionMetadata,
  OptionSetMetadata,
  PicklistAttributeMetadata,
} from "../metadata/types";
import {
  isEnumType,
  isLookupType,
  mapAttributeTypeToTS,
} from "../mapper/typeMapper";

// -------------------------------------------------------
// Helpers
// -------------------------------------------------------

/** Convert a Dataverse logical name to PascalCase for use as a TS identifier */
export function toPascalCase(logicalName: string): string {
  return logicalName
    .split("_")
    .map((seg) => seg.charAt(0).toUpperCase() + seg.slice(1))
    .join("_");
}

/** Make a safe enum member name from an option label */
function toEnumMemberName(label: string): string {
  // Strip non-alphanumeric (keep spaces for splitting)
  let cleaned = label.replace(/[^a-zA-Z0-9 _]/g, "").trim();
  // PascalCase each word
  cleaned = cleaned
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
  // If starts with digit, prefix with _
  if (/^\d/.test(cleaned)) {
    cleaned = "_" + cleaned;
  }
  return cleaned || "_Unknown";
}

/** Get the English label from a Label structure */
function getLabel(label: { LocalizedLabels: { Label: string; LanguageCode: number }[] }): string {
  const english = label.LocalizedLabels.find((l) => l.LanguageCode === 1033);
  return english?.Label ?? label.LocalizedLabels[0]?.Label ?? "";
}

// -------------------------------------------------------
// Emitted file representation
// -------------------------------------------------------

export interface EmittedFile {
  /** Filename without extension, e.g. "account" */
  name: string;
  /** Full TypeScript source */
  content: string;
}

// -------------------------------------------------------
// Emitter
// -------------------------------------------------------

/**
 * Takes the fetched metadata bundles for all requested entities and
 * produces TypeScript source files.
 *
 * @param bundles  Map of logicalName → metadata bundle
 * @param configuredEntities  Set of logical names the user has asked to generate
 */
export function emitAll(
  bundles: Map<string, EntityDefinitionBundle>,
  configuredEntities: Set<string>
): EmittedFile[] {
  const files: EmittedFile[] = [];

  for (const [logicalName, bundle] of bundles) {
    files.push(emitEntityFile(logicalName, bundle, configuredEntities));
  }

  return files;
}

/**
 * Emit a single entity file containing enums and an interface.
 */
function emitEntityFile(
  logicalName: string,
  bundle: EntityDefinitionBundle,
  configuredEntities: Set<string>
): EmittedFile {
  const interfaceName = toPascalCase(logicalName);
  const lines: string[] = [];
  const imports = new Map<string, Set<string>>(); // file → set of imported names

  // Helper to register an import
  const addImport = (fromEntity: string, name: string) => {
    if (fromEntity === logicalName) return; // no self-import
    if (!imports.has(fromEntity)) imports.set(fromEntity, new Set());
    imports.get(fromEntity)!.add(name);
  };

  // ----------------------------------
  // 1. Build enum map: attribute logicalName → enum info
  // ----------------------------------
  const enumMap = new Map<
    string,
    { enumName: string; options: OptionMetadata[] }
  >();

  const allPicklistAttrs: PicklistAttributeMetadata[] = [
    ...bundle.picklistAttributes,
    ...bundle.statusAttributes,
    ...bundle.stateAttributes,
    ...bundle.multiSelectPicklistAttributes,
  ];

  for (const pa of allPicklistAttrs) {
    const optionSet: OptionSetMetadata | null =
      pa.GlobalOptionSet ?? pa.OptionSet;
    if (!optionSet || optionSet.Options.length === 0) continue;

    const enumName = `${interfaceName}_${toPascalCase(pa.LogicalName)}`;
    enumMap.set(pa.LogicalName, {
      enumName,
      options: optionSet.Options,
    });
  }

  // Multi-select logical names for array typing
  const multiSelectNames = new Set(
    bundle.multiSelectPicklistAttributes.map((a) => a.LogicalName)
  );

  // ----------------------------------
  // 2. Build lookup map: attribute logicalName → target entities
  // ----------------------------------
  const lookupTargets = new Map<string, string[]>();
  for (const la of bundle.lookupAttributes) {
    lookupTargets.set(la.LogicalName, la.Targets);
  }

  // ----------------------------------
  // 3. Build navigation property maps
  // ----------------------------------

  // Single-valued nav props (ManyToOne): e.g. primarycontactid → Contact
  interface SingleNavProp {
    navPropertyName: string;
    targetEntity: string;
    targetInterfaceName: string;
  }
  const singleNavProps: SingleNavProp[] = [];

  for (const rel of bundle.manyToOneRelationships) {
    if (!configuredEntities.has(rel.ReferencedEntity)) continue;
    singleNavProps.push({
      navPropertyName: rel.ReferencingEntityNavigationPropertyName,
      targetEntity: rel.ReferencedEntity,
      targetInterfaceName: toPascalCase(rel.ReferencedEntity),
    });
    addImport(rel.ReferencedEntity, toPascalCase(rel.ReferencedEntity));
  }

  // Collection-valued nav props (OneToMany): e.g. contact_customer_accounts → Contact[]
  interface CollectionNavProp {
    navPropertyName: string;
    targetEntity: string;
    targetInterfaceName: string;
  }
  const collectionNavProps: CollectionNavProp[] = [];

  for (const rel of bundle.oneToManyRelationships) {
    if (!configuredEntities.has(rel.ReferencingEntity)) continue;
    collectionNavProps.push({
      navPropertyName: rel.ReferencedEntityNavigationPropertyName,
      targetEntity: rel.ReferencingEntity,
      targetInterfaceName: toPascalCase(rel.ReferencingEntity),
    });
    addImport(rel.ReferencingEntity, toPascalCase(rel.ReferencingEntity));
  }

  // ManyToMany nav props
  const manyToManyNavProps: CollectionNavProp[] = [];

  for (const rel of bundle.manyToManyRelationships) {
    const isEntity1 = rel.Entity1LogicalName === logicalName;
    const otherEntity = isEntity1
      ? rel.Entity2LogicalName
      : rel.Entity1LogicalName;
    const navPropName = isEntity1
      ? rel.Entity1NavigationPropertyName
      : rel.Entity2NavigationPropertyName;

    if (!configuredEntities.has(otherEntity)) continue;

    manyToManyNavProps.push({
      navPropertyName: navPropName,
      targetEntity: otherEntity,
      targetInterfaceName: toPascalCase(otherEntity),
    });
    addImport(otherEntity, toPascalCase(otherEntity));
  }

  // ----------------------------------
  // 4. Emit: file header + imports
  // ----------------------------------
  lines.push(
    `// Auto-generated by dataverse-types-builder`,
    `// Entity: ${logicalName} (${bundle.entity.EntitySetName})`,
    `// Generated: ${new Date().toISOString()}`,
    ``
  );

  // Sort imports for deterministic output
  const sortedImports = [...imports.entries()].sort(([a], [b]) =>
    a.localeCompare(b)
  );
  for (const [fromEntity, names] of sortedImports) {
    const sortedNames = [...names].sort().join(", ");
    lines.push(`import type { ${sortedNames} } from "./${fromEntity}";`);
  }
  if (sortedImports.length > 0) lines.push("");

  // ----------------------------------
  // 5. Emit: enum declarations
  // ----------------------------------
  for (const [, { enumName, options }] of enumMap) {
    lines.push(`export enum ${enumName} {`);
    // Deduplicate enum member names
    const usedNames = new Set<string>();
    for (const opt of options) {
      let memberName = toEnumMemberName(getLabel(opt.Label));
      // Handle duplicate names by appending the value
      if (usedNames.has(memberName)) {
        memberName = `${memberName}_${opt.Value}`;
      }
      usedNames.add(memberName);
      lines.push(`  ${memberName} = ${opt.Value},`);
    }
    lines.push(`}`, ``);
  }

  // ----------------------------------
  // 6. Emit: interface
  // ----------------------------------
  lines.push(`export interface ${interfaceName} {`);

  // Skip attributes that are lookup-typed (we emit nav props + raw _value fields instead)
  const lookupLogicalNames = new Set(lookupTargets.keys());

  // Sort attributes by logical name for deterministic output
  const sortedAttrs = [...bundle.attributes].sort((a, b) =>
    a.LogicalName.localeCompare(b.LogicalName)
  );

  for (const attr of sortedAttrs) {
    // Skip lookup-typed attributes from the main property list.
    // Their bare logical name is the navigation property (emitted below),
    // and the raw GUID is emitted as _logicalname_value.
    if (isLookupType(attr.AttributeType)) continue;

    const tsType = resolveAttributeType(attr, enumMap, multiSelectNames);
    if (tsType === null) continue; // skip unresolvable

    const nullable = isNullable(attr);
    const typeStr = nullable ? `${tsType} | null` : tsType;
    const description = getLabel(attr.DisplayName);
    if (description) {
      lines.push(`  /** ${description} */`);
    }
    lines.push(`  ${attr.LogicalName}: ${typeStr};`);
  }

  // Raw lookup GUID fields: _logicalname_value
  // (these exist in OData JSON alongside the nav props)
  for (const attr of sortedAttrs) {
    if (!isLookupType(attr.AttributeType)) continue;
    // The raw value field is already emitted above as type string.
    // Dataverse OData returns it as _logicalname_value; the base
    // attribute LogicalName matches the nav prop name, not the _value field.
    // We emit the _value field explicitly.
    const rawFieldName = `_${attr.LogicalName}_value`;
    const description = getLabel(attr.DisplayName);
    if (description) {
      lines.push(`  /** ${description} (raw GUID) */`);
    }
    lines.push(`  ${rawFieldName}?: string | null;`);
  }

  // Single-valued navigation properties (ManyToOne expansions)
  if (singleNavProps.length > 0) {
    lines.push("");
    lines.push("  // --- Single-valued navigation properties ($expand) ---");
    for (const nav of singleNavProps) {
      lines.push(
        `  ${nav.navPropertyName}?: ${nav.targetInterfaceName} | null;`
      );
    }
  }

  // Collection-valued navigation properties (OneToMany expansions)
  if (collectionNavProps.length > 0) {
    lines.push("");
    lines.push(
      "  // --- Collection-valued navigation properties ($expand) ---"
    );
    for (const nav of collectionNavProps) {
      lines.push(`  ${nav.navPropertyName}?: ${nav.targetInterfaceName}[];`);
    }
  }

  // ManyToMany navigation properties
  if (manyToManyNavProps.length > 0) {
    lines.push("");
    lines.push("  // --- Many-to-many navigation properties ($expand) ---");
    for (const nav of manyToManyNavProps) {
      lines.push(`  ${nav.navPropertyName}?: ${nav.targetInterfaceName}[];`);
    }
  }

  lines.push(`}`);
  lines.push("");

  return {
    name: logicalName,
    content: lines.join("\n"),
  };
}

// -------------------------------------------------------
// Attribute type resolution
// -------------------------------------------------------

function resolveAttributeType(
  attr: AttributeMetadata,
  enumMap: Map<string, { enumName: string }>,
  multiSelectNames: Set<string>
): string | null {
  // If it's an enum type, use the generated enum
  if (isEnumType(attr.AttributeType)) {
    const enumInfo = enumMap.get(attr.LogicalName);
    if (enumInfo) return enumInfo.enumName;
    // Fallback: no option set metadata found
    return "number";
  }

  // MultiSelect picklists → enum[]
  if (
    attr.AttributeType === "Virtual" &&
    multiSelectNames.has(attr.LogicalName)
  ) {
    const enumInfo = enumMap.get(attr.LogicalName);
    if (enumInfo) return `${enumInfo.enumName}[]`;
    return "number[]";
  }

  // Skip Virtual attributes that aren't multi-select
  if (attr.AttributeType === "Virtual") {
    return null;
  }

  // Standard type mapping
  const mapped = mapAttributeTypeToTS(attr.AttributeType);
  return mapped;
}

function isNullable(attr: AttributeMetadata): boolean {
  // SystemRequired and ApplicationRequired fields are not nullable
  const level = attr.RequiredLevel?.Value;
  return level !== "SystemRequired" && level !== "ApplicationRequired";
}
