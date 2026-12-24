/**
 * Builds a case-insensitive, SQL-LIKE-style matcher for a search term.
 *
 * A plain value remains a substring search for backwards compatibility.
 * `%` matches zero or more characters and `_` matches exactly one character.
 * The pattern is compiled once, so filtering thousands of rows stays cheap.
 */
export const createSearchMatcher = (term: unknown): ((value: unknown) => boolean) => {
  const query = String(term ?? '').trim();
  if (!query) return () => true;

  const pattern = new RegExp(
    query
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/%/g, '.*')
      .replace(/_/g, '.'),
    'i',
  );

  return (value: unknown) => pattern.test(String(value ?? ''));
};

/** One-off match; use createSearchMatcher when testing many values against one term. */
export const matchesSearchTerm = (value: unknown, term: unknown): boolean => createSearchMatcher(term)(value);

/**
 * Filters the application list without filtering an application's loaded subtree.
 *
 * The application search field is used to locate an application, not to search its
 * contents.  Returning the original application rows is deliberate: a later lazy
 * `explodeApplication` response must remain wholly visible, even when none of its
 * child labels match the application search text.
 */
export const filterApplicationsBySearch = <T extends { label: string }>(
  applications: T[],
  term: unknown,
): T[] => {
  const matches = createSearchMatcher(term);
  return (applications || []).filter((application) => matches(application.label));
};
