import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalogSchema, type Catalog } from '../validation/catalog.js';

let cachedCatalog: Catalog | null = null;

/**
 * Resolves the absolute path to server/data/catalog.json
 */
export function resolveCatalogPath(customPath?: string): string {
  if (customPath) return customPath;
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(currentDir, '../../data/catalog.json');
}

/**
 * Loads, parses, and validates the catalog JSON file.
 * Throws with a descriptive message if the file is missing, malformed JSON,
 * or fails Zod validation (e.g. duplicate slugs, duplicate planIds, invalid categories or dates).
 */
export function loadAndValidateCatalog(customPath?: string): Catalog {
  const filePath = resolveCatalogPath(customPath);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Catalog file not found at: ${filePath}`);
  }

  let rawContent: string;
  try {
    rawContent = fs.readFileSync(filePath, 'utf-8');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to read catalog file at ${filePath}: ${msg}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawContent);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Catalog JSON is malformed at ${filePath}: ${msg}`);
  }

  const result = catalogSchema.safeParse(parsed);
  if (!result.success) {
    const formattedErrors = result.error.errors
      .map(e => `${e.path.join('.') || 'root'}: ${e.message}`)
      .join('; ');
    throw new Error(`Catalog validation failed: ${formattedErrors}`);
  }

  cachedCatalog = result.data;
  return cachedCatalog;
}

/**
 * Retrieves the validated catalog, loading it if not yet cached.
 */
export function getCatalog(): Catalog {
  if (!cachedCatalog) {
    return loadAndValidateCatalog();
  }
  return cachedCatalog;
}

/**
 * Clears or overrides the cached catalog (useful in unit tests).
 */
export function resetCachedCatalog(): void {
  cachedCatalog = null;
}
