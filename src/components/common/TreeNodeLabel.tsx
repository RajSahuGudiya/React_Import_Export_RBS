import { Icon } from '@/components/base/Icon';
import { getNodeIcon } from '@/constants/nodeIcons';
import { cx } from '@/utils/cx';
import { Ellipsis } from './Ellipsis';
import { Spinner } from './Spinner';

interface TreeNodeLabelProps {
  label: string;
  type: string;
  /** Image used instead of the type's icon (applications). */
  imageSrc?: string;
  strong?: boolean;
  /** The row's children are loading: a spinner takes the icon's place. */
  loading?: boolean;
}

/** Icon and label of a tree row. */
export function TreeNodeLabel({ label, type, imageSrc, strong, loading }: TreeNodeLabelProps) {
  return (
    <span
      className={cx('flex min-w-0 flex-1 items-center gap-1.5 pr-2', strong && 'font-semibold')}
      aria-busy={loading || undefined}
    >
      <span className="grid size-[18px] shrink-0 place-items-center">
        {loading ? (
          <Spinner size={15} />
        ) : imageSrc ? (
          <img src={imageSrc} alt="" className="size-4 object-contain" />
        ) : (
          <Icon icon={getNodeIcon(type)} className="text-fg-subtle" />
        )}
      </span>
      <Ellipsis text={label} />
    </span>
  );
}
