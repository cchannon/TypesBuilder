import axios, { AxiosInstance } from "axios";
import {
  AttributeMetadata,
  EntityMetadata,
  LookupAttributeMetadata,
  ManyToManyRelationshipMetadata,
  ODataCollection,
  OneToManyRelationshipMetadata,
  PicklistAttributeMetadata,
} from "./types";

const API_VERSION = "v9.2";

/**
 * Aggregated metadata for a single entity, ready for code generation.
 */
export interface EntityDefinitionBundle {
  entity: EntityMetadata;
  attributes: AttributeMetadata[];
  picklistAttributes: PicklistAttributeMetadata[];
  statusAttributes: PicklistAttributeMetadata[];
  stateAttributes: PicklistAttributeMetadata[];
  multiSelectPicklistAttributes: PicklistAttributeMetadata[];
  lookupAttributes: LookupAttributeMetadata[];
  oneToManyRelationships: OneToManyRelationshipMetadata[];
  manyToOneRelationships: OneToManyRelationshipMetadata[];
  manyToManyRelationships: ManyToManyRelationshipMetadata[];
}

export class MetadataClient {
  private http: AxiosInstance;

  constructor(dataverseUrl: string, accessToken: string) {
    this.http = axios.create({
      baseURL: `${dataverseUrl}/api/data/${API_VERSION}`,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
        "OData-MaxVersion": "4.0",
        "OData-Version": "4.0",
      },
    });
  }

  // -------------------------------------------------------
  // Entity definition
  // -------------------------------------------------------

  async getEntityDefinition(logicalName: string): Promise<EntityMetadata> {
    const { data } = await this.http.get<EntityMetadata>(
      `EntityDefinitions(LogicalName='${logicalName}')`,
      {
        params: {
          $select:
            "LogicalName,SchemaName,EntitySetName,DisplayName,PrimaryIdAttribute,PrimaryNameAttribute",
        },
      }
    );
    return data;
  }

  // -------------------------------------------------------
  // Attributes (base)
  // -------------------------------------------------------

  async getAttributes(logicalName: string): Promise<AttributeMetadata[]> {
    const { data } = await this.http.get<ODataCollection<AttributeMetadata>>(
      `EntityDefinitions(LogicalName='${logicalName}')/Attributes`,
      {
        params: {
          $select: [
            "LogicalName",
            "SchemaName",
            "DisplayName",
            "Description",
            "AttributeType",
            "AttributeTypeName",
            "RequiredLevel",
            "IsValidForCreate",
            "IsValidForUpdate",
            "IsValidForRead",
          ].join(","),
          $filter: "IsValidForRead eq true",
        },
      }
    );
    return data.value;
  }

  // -------------------------------------------------------
  // Type-cast attribute queries (picklists, status, state, multi-select)
  // -------------------------------------------------------

  private async getTypedPicklistAttributes(
    logicalName: string,
    odataType: string
  ): Promise<PicklistAttributeMetadata[]> {
    const { data } = await this.http.get<
      ODataCollection<PicklistAttributeMetadata>
    >(
      `EntityDefinitions(LogicalName='${logicalName}')/Attributes/${odataType}`,
      {
        params: {
          $select: "LogicalName,SchemaName",
          $expand: "OptionSet($select=Options,Name,DisplayName,OptionSetType,IsGlobal),GlobalOptionSet($select=Options,Name,DisplayName,OptionSetType,IsGlobal)",
        },
      }
    );
    return data.value;
  }

  async getPicklistAttributes(
    logicalName: string
  ): Promise<PicklistAttributeMetadata[]> {
    return this.getTypedPicklistAttributes(
      logicalName,
      "Microsoft.Dynamics.CRM.PicklistAttributeMetadata"
    );
  }

  async getStatusAttributes(
    logicalName: string
  ): Promise<PicklistAttributeMetadata[]> {
    return this.getTypedPicklistAttributes(
      logicalName,
      "Microsoft.Dynamics.CRM.StatusAttributeMetadata"
    );
  }

  async getStateAttributes(
    logicalName: string
  ): Promise<PicklistAttributeMetadata[]> {
    return this.getTypedPicklistAttributes(
      logicalName,
      "Microsoft.Dynamics.CRM.StateAttributeMetadata"
    );
  }

  async getMultiSelectPicklistAttributes(
    logicalName: string
  ): Promise<PicklistAttributeMetadata[]> {
    return this.getTypedPicklistAttributes(
      logicalName,
      "Microsoft.Dynamics.CRM.MultiSelectPicklistAttributeMetadata"
    );
  }

  // -------------------------------------------------------
  // Lookup attributes
  // -------------------------------------------------------

  async getLookupAttributes(
    logicalName: string
  ): Promise<LookupAttributeMetadata[]> {
    const { data } = await this.http.get<
      ODataCollection<LookupAttributeMetadata>
    >(
      `EntityDefinitions(LogicalName='${logicalName}')/Attributes/Microsoft.Dynamics.CRM.LookupAttributeMetadata`,
      {
        params: {
          $select: "LogicalName,SchemaName,Targets",
        },
      }
    );
    return data.value;
  }

  // -------------------------------------------------------
  // Relationships
  // -------------------------------------------------------

  async getOneToManyRelationships(
    logicalName: string
  ): Promise<OneToManyRelationshipMetadata[]> {
    const { data } = await this.http.get<
      ODataCollection<OneToManyRelationshipMetadata>
    >(
      `EntityDefinitions(LogicalName='${logicalName}')/OneToManyRelationships`,
      {
        params: {
          $select: [
            "SchemaName",
            "ReferencingEntity",
            "ReferencingAttribute",
            "ReferencedEntity",
            "ReferencingEntityNavigationPropertyName",
            "ReferencedEntityNavigationPropertyName",
          ].join(","),
        },
      }
    );
    return data.value;
  }

  async getManyToOneRelationships(
    logicalName: string
  ): Promise<OneToManyRelationshipMetadata[]> {
    const { data } = await this.http.get<
      ODataCollection<OneToManyRelationshipMetadata>
    >(
      `EntityDefinitions(LogicalName='${logicalName}')/ManyToOneRelationships`,
      {
        params: {
          $select: [
            "SchemaName",
            "ReferencingEntity",
            "ReferencingAttribute",
            "ReferencedEntity",
            "ReferencingEntityNavigationPropertyName",
            "ReferencedEntityNavigationPropertyName",
          ].join(","),
        },
      }
    );
    return data.value;
  }

  async getManyToManyRelationships(
    logicalName: string
  ): Promise<ManyToManyRelationshipMetadata[]> {
    const { data } = await this.http.get<
      ODataCollection<ManyToManyRelationshipMetadata>
    >(
      `EntityDefinitions(LogicalName='${logicalName}')/ManyToManyRelationships`,
      {
        params: {
          $select: [
            "SchemaName",
            "Entity1LogicalName",
            "Entity2LogicalName",
            "Entity1NavigationPropertyName",
            "Entity2NavigationPropertyName",
            "IntersectEntityName",
          ].join(","),
        },
      }
    );
    return data.value;
  }

  // -------------------------------------------------------
  // Bundle: fetch everything for one entity
  // -------------------------------------------------------

  async getEntityBundle(logicalName: string): Promise<EntityDefinitionBundle> {
    const [
      entity,
      attributes,
      picklistAttributes,
      statusAttributes,
      stateAttributes,
      multiSelectPicklistAttributes,
      lookupAttributes,
      oneToManyRelationships,
      manyToOneRelationships,
      manyToManyRelationships,
    ] = await Promise.all([
      this.getEntityDefinition(logicalName),
      this.getAttributes(logicalName),
      this.getPicklistAttributes(logicalName),
      this.getStatusAttributes(logicalName),
      this.getStateAttributes(logicalName),
      this.getMultiSelectPicklistAttributes(logicalName),
      this.getLookupAttributes(logicalName),
      this.getOneToManyRelationships(logicalName),
      this.getManyToOneRelationships(logicalName),
      this.getManyToManyRelationships(logicalName),
    ]);

    return {
      entity,
      attributes,
      picklistAttributes,
      statusAttributes,
      stateAttributes,
      multiSelectPicklistAttributes,
      lookupAttributes,
      oneToManyRelationships,
      manyToOneRelationships,
      manyToManyRelationships,
    };
  }
}
