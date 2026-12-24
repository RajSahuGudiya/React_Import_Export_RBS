/**
 * Builds the text for the global loading overlay so every view uses one format:
 * "<Action> <item name>..."  (e.g. "Exporting 606 Implementation...", "Pasting into Support...")
 * or just "<Action>..." when there is no item.
 */
export const busyMessage = (action: string, name?: string): string => {
  const item = String(name ?? '').trim();
  return item ? `${action} ${item}...` : `${action}...`;
};
