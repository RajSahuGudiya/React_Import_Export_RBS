/** Names of the entries whose value is empty (undefined, null, "", 0, false). */
export const findMissingFields = (fields: Record<string, unknown>): string[] =>
  Object.keys(fields).filter((name) => !fields[name]);

/** Throws when any value is empty, naming every missing field. */
export function requireFields(
  fields: Record<string, unknown>,
  { prefix, action, nodeType }: { prefix: string; action: string; nodeType: string },
): void {
  const missing = findMissingFields(fields);
  if (missing.length > 0) {
    throw new Error(
      `${prefix} Cannot ${action} "${nodeType}": missing required field(s): ${missing.join(', ')}.`,
    );
  }
}
