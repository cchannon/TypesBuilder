import {
  ConfidentialClientApplication,
  Configuration,
} from "@azure/msal-node";
import { AuthConfig } from "./config";

/**
 * Acquires an OAuth2 access token for the Dataverse Web API
 * using MSAL client credentials flow.
 */
export async function acquireToken(
  auth: AuthConfig,
  dataverseUrl: string
): Promise<string> {
  const msalConfig: Configuration = {
    auth: {
      clientId: auth.clientId,
      authority: `https://login.microsoftonline.com/${auth.tenantId}`,
      clientSecret: auth.clientSecret,
    },
  };

  const cca = new ConfidentialClientApplication(msalConfig);

  // Dataverse scope is always <org-url>/.default
  const result = await cca.acquireTokenByClientCredential({
    scopes: [`${dataverseUrl}/.default`],
  });

  if (!result?.accessToken) {
    throw new Error(
      "Failed to acquire access token. Check your tenantId, clientId, and clientSecret."
    );
  }

  return result.accessToken;
}
