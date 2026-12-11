function readBool(value: string | undefined, fallback: boolean) {
  if (value === undefined) return fallback;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

function composeMongoUri() {
  const host = process.env.AVVADO_MONGO_HOST;
  if (!host) return undefined;

  const port = process.env.AVVADO_MONGO_PORT || "27017";
  const database = process.env.AVVADO_MONGO_DATABASE || "avvado";
  const username = process.env.MONGO_INITDB_ROOT_USERNAME;
  const password = process.env.MONGO_INITDB_ROOT_PASSWORD;

  if (!username || !password) {
    return `mongodb://${host}:${port}/${database}`;
  }

  const credentials = `${encodeURIComponent(username)}:${encodeURIComponent(password)}@`;
  return `mongodb://${credentials}${host}:${port}/${database}?authSource=admin`;
}

const dockerMongoUri = composeMongoUri();
if (dockerMongoUri) {
  // Some Yappio-backed models are loaded before the application body runs.
  // Set DB_URI while this first configuration module is being evaluated.
  process.env.DB_URI = dockerMongoUri;
}

export const env = {
  PORT: Number(process.env.PORT || "8080"),
  AVVADO_DB_URI:
    dockerMongoUri || process.env.AVVADO_DB_URI || "mongodb://localhost:27017/avvado",
  AVVADO_INGESTION_ENABLED: readBool(process.env.AVVADO_INGESTION_ENABLED, false),
  AVVADO_DOCUMENT_ROOT: process.env.AVVADO_DOCUMENT_ROOT || "/documents",
  AVVADO_CONFIDENCE_THRESHOLD: Number(process.env.AVVADO_CONFIDENCE_THRESHOLD || "0.75"),
  OCR_BRIDGE_URL: process.env.OCR_BRIDGE_URL || "http://localhost:8090",
  // yappio-auth issues the access tokens; this API accepts those for its own public address.
  AUTH_ISSUER: process.env.AUTH_ISSUER || "https://auth.yappai.de",
  AVVADO_API_URL: (process.env.AVVADO_API_URL || "https://avvado-api.yappai.de").replace(/\/$/, ""),
  // The main site and the admin site, live and in development.
  ALLOWED_ORIGINS: (
    process.env.ALLOWED_ORIGINS ||
    "https://avvado.yappai.de,https://avvado-admin.yappai.de,http://localhost:5186,http://localhost:5187"
  )
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean),
  // The name of the agent connection in Yappai Host that reads documents.
  AVVADO_AGENT: process.env.AVVADO_AGENT || "reader"
};
