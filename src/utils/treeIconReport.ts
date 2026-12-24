interface ReportReaders<T> {
  childrenOf: (node: T) => T[] | null | undefined;
  typeOf: (node: T) => string;
  labelOf: (node: T) => string;
  iconOf: (node: T) => string;
  isFallbackIcon: (node: T) => boolean;
  detailsOf?: (node: T) => Record<string, unknown>;
}

interface ReportItem {
  level: number;
  label: string;
  type: string;
  icon: string;
  iconFallback?: true;
  details?: Record<string, unknown>;
}

/**
 * Developer log of what an opened application shows: every child row with its level, type and
 * icon, plus a per-type summary that flags types showing the fallback icon.
 */
export function buildTreeIconReport<T>(nodes: T[], read: ReportReaders<T>) {
  const items: ReportItem[] = [];
  const byType: Record<string, { count: number; icon: string }> = {};
  const fallback = new Set<string>();
  let maxDepth = 0;

  const walk = (list: T[], level: number) => {
    for (const node of list) {
      const type = read.typeOf(node) || 'UNKNOWN';
      const icon = read.iconOf(node);
      const isFallback = read.isFallbackIcon(node);
      const details = compact(read.detailsOf?.(node) ?? {});
      items.push({
        level,
        label: read.labelOf(node),
        type,
        icon,
        ...(isFallback && { iconFallback: true as const }),
        ...(Object.keys(details).length > 0 && { details }),
      });
      byType[type] ??= { count: 0, icon };
      byType[type].count++;
      if (isFallback) fallback.add(type);
      maxDepth = Math.max(maxDepth, level);
      walk(read.childrenOf(node) ?? [], level + 1);
    }
  };
  walk(nodes, 1);

  return {
    summary: { total: items.length, byType, fallbackIconTypes: [...fallback].sort(), maxDepth },
    items,
  };
}

const compact = (obj: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  );
