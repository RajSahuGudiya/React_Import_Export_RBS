/**
 * Node type names: the servlet uses two spellings for some types.
 *
 * Tree data (explodeApplication) can say COMPRESSEDPATH / ATTRIBUTESEARCH; the app works
 * with COMPRESSED_PATH / MODEL_SEARCH_ATTRIBUTE internally (export, import, delete handlers),
 * and getItemDetails expects the short spelling back.
 */
export const NODE_TYPE_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  COMPRESSEDPATH: 'COMPRESSED_PATH',
  ATTRIBUTESEARCH: 'MODEL_SEARCH_ATTRIBUTE',
});

const API_NODE_TYPES: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(Object.entries(NODE_TYPE_ALIASES).map(([apiType, appType]) => [appType, apiType])),
);

/** Servlet spelling → the app's canonical type (COMPRESSEDPATH → COMPRESSED_PATH). Others unchanged. */
export const normalizeNodeType = (type: string): string => NODE_TYPE_ALIASES[type] || type;

/** The app's canonical type → the spelling getItemDetails expects (COMPRESSED_PATH → COMPRESSEDPATH). */
export const toApiNodeType = (type: string): string => API_NODE_TYPES[type] || type;
