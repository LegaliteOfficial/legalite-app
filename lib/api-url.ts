// Backend defaults to port 3001 (see legalite-backend/src/main.ts). The
// GraphQL endpoint is at /graphql because the GraphQLModule opts out of
// useGlobalPrefix; if you re-enable that flag, change this to /api/graphql.
export const GRAPHQL_URL =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? 'https://legalite-backend-production.up.railway.app/graphql'

/** Origin of the API, such as https://api.example.com. */
export function apiOrigin(graphqlUrl: string = GRAPHQL_URL): string {
  return new URL(graphqlUrl).origin
}

/**
 * An absolute URL on the API. Download links come back from the API either
 * absolute or as a path (`/api/files/download/...`); a path is resolved
 * against the API's origin, never the app's.
 */
export function apiUrl(pathOrUrl: string, graphqlUrl: string = GRAPHQL_URL): string {
  return new URL(pathOrUrl, `${apiOrigin(graphqlUrl)}/`).toString()
}
