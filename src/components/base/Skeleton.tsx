import { cx } from '@/utils/cx';

/** Placeholder lines while content loads. */
export function Skeleton({ rows }: { rows: number }) {
  return (
    <div className="el-skeleton is-animated" role="status" aria-label="Loading">
      {Array.from({ length: rows + 1 }, (_, index) => (
        <div
          key={index}
          className={cx(
            'el-skeleton__item el-skeleton__p',
            index === 0 ? 'is-first' : 'el-skeleton__paragraph',
            index === rows && rows > 1 && 'is-last',
          )}
        />
      ))}
    </div>
  );
}
