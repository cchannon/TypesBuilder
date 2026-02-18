import { AttributeTypeCode } from "../metadata/types";

/**
 * Maps a Dataverse AttributeTypeCode to the base TypeScript type string.
 *
 * Picklist / Status / State / Virtual (MultiSelect) are handled separately
 * by the emitter using generated enums, so they're not mapped here.
 *
 * Lookup / Owner / Customer are handled via navigation properties by the
 * emitter. The raw `_fieldname_value` GUID field maps to `string`.
 */
export function mapAttributeTypeToTS(
  attributeType: AttributeTypeCode
): string | null {
  switch (attributeType) {
    // Strings
    case "String":
    case "Memo":
    case "EntityName":
      return "string";

    // Numbers
    case "Integer":
    case "BigInt":
    case "Decimal":
    case "Double":
    case "Money":
      return "number";

    // Boolean
    case "Boolean":
      return "boolean";

    // Date/time — ISO 8601 string in JSON
    case "DateTime":
      return "string";

    // GUIDs — represented as strings
    case "Uniqueidentifier":
      return "string";

    // Lookups: the raw _value field is a GUID string.
    // Navigation properties are generated separately.
    case "Lookup":
    case "Owner":
    case "Customer":
      return "string";

    // Enums — handled by emitter with generated enums
    case "Picklist":
    case "State":
    case "Status":
      return null; // signal to emitter: use the generated enum

    // Virtual can be MultiSelectPicklist (handled separately) or computed
    case "Virtual":
      return null;

    // Binary / images / files
    case "Image":
    case "File":
      return "string"; // base64 or URL depending on retrieval

    // Rarely used / internal
    case "CalendarRules":
    case "PartyList":
    case "ManagedProperty":
      return "any";

    default:
      return "any";
  }
}

/**
 * Whether the attribute represents a raw lookup GUID value.
 * These appear as `_logicalname_value` in OData JSON.
 */
export function isLookupType(attributeType: AttributeTypeCode): boolean {
  return (
    attributeType === "Lookup" ||
    attributeType === "Owner" ||
    attributeType === "Customer"
  );
}

/**
 * Whether the attribute is an enum-like type that should use a generated enum.
 */
export function isEnumType(attributeType: AttributeTypeCode): boolean {
  return (
    attributeType === "Picklist" ||
    attributeType === "State" ||
    attributeType === "Status"
  );
}
