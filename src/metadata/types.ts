// -------------------------------------------------------
// Types modelling the Dataverse Web API metadata responses
// -------------------------------------------------------

/** Localized label */
export interface LocalizedLabel {
  Label: string;
  LanguageCode: number;
}

/** Label wrapper with localized values */
export interface Label {
  LocalizedLabels: LocalizedLabel[];
  UserLocalizedLabel: LocalizedLabel | null;
}

// -------------------------------------------------------
// Entity metadata
// -------------------------------------------------------

export interface EntityMetadata {
  MetadataId: string;
  LogicalName: string;
  SchemaName: string;
  EntitySetName: string;
  DisplayName: Label;
  PrimaryIdAttribute: string;
  PrimaryNameAttribute: string;
}

// -------------------------------------------------------
// Attribute metadata
// -------------------------------------------------------

export type AttributeTypeCode =
  | "Boolean"
  | "Customer"
  | "DateTime"
  | "Decimal"
  | "Double"
  | "Integer"
  | "Lookup"
  | "Memo"
  | "Money"
  | "Owner"
  | "PartyList"
  | "Picklist"
  | "State"
  | "Status"
  | "String"
  | "Uniqueidentifier"
  | "CalendarRules"
  | "Virtual"
  | "BigInt"
  | "ManagedProperty"
  | "EntityName"
  | "Image"
  | "File";

export interface AttributeTypeName {
  Value: string; // e.g. "StringType", "LookupType"
}

export interface RequiredLevel {
  Value: "None" | "SystemRequired" | "ApplicationRequired" | "Recommended";
  CanBeChanged: boolean;
}

export interface AttributeMetadata {
  MetadataId: string;
  LogicalName: string;
  SchemaName: string;
  DisplayName: Label;
  Description: Label;
  AttributeType: AttributeTypeCode;
  AttributeTypeName: AttributeTypeName;
  RequiredLevel: RequiredLevel;
  IsValidForCreate: boolean;
  IsValidForUpdate: boolean;
  IsValidForRead: boolean;
  MaxLength?: number;
  /** Present on numeric types */
  MinValue?: number;
  MaxValue?: number;
  Precision?: number;
}

// -------------------------------------------------------
// Option set / picklist metadata
// -------------------------------------------------------

export interface OptionMetadata {
  Value: number;
  Label: Label;
  Description: Label;
  Color: string | null;
}

export interface OptionSetMetadata {
  MetadataId: string;
  Name: string;
  DisplayName: Label;
  OptionSetType: "Picklist" | "State" | "Status" | "Boolean";
  Options: OptionMetadata[];
  IsGlobal: boolean;
}

/**
 * Returned when querying with a type-cast like
 * Attributes/Microsoft.Dynamics.CRM.PicklistAttributeMetadata
 */
export interface PicklistAttributeMetadata {
  MetadataId: string;
  LogicalName: string;
  SchemaName: string;
  OptionSet: OptionSetMetadata;
  GlobalOptionSet: OptionSetMetadata | null;
}

// -------------------------------------------------------
// Lookup attribute metadata
// -------------------------------------------------------

export interface LookupAttributeMetadata {
  MetadataId: string;
  LogicalName: string;
  SchemaName: string;
  /** Entity logical names this lookup can reference */
  Targets: string[];
}

// -------------------------------------------------------
// Relationship metadata
// -------------------------------------------------------

/** OneToMany or ManyToOne relationship */
export interface OneToManyRelationshipMetadata {
  MetadataId: string;
  SchemaName: string;
  /** Entity that has the lookup/FK column */
  ReferencingEntity: string;
  /** The lookup attribute logical name on the referencing entity */
  ReferencingAttribute: string;
  /** Entity being referenced (the "one" side) */
  ReferencedEntity: string;
  /** Navigation property name on the referencing entity (single-valued) */
  ReferencingEntityNavigationPropertyName: string;
  /** Navigation property name on the referenced entity (collection-valued) */
  ReferencedEntityNavigationPropertyName: string;
}

export interface ManyToManyRelationshipMetadata {
  MetadataId: string;
  SchemaName: string;
  Entity1LogicalName: string;
  Entity2LogicalName: string;
  Entity1NavigationPropertyName: string;
  Entity2NavigationPropertyName: string;
  IntersectEntityName: string;
}

// -------------------------------------------------------
// OData collection response wrapper
// -------------------------------------------------------

export interface ODataCollection<T> {
  "@odata.context"?: string;
  value: T[];
}
