import { Button, type ButtonType } from '@/components/base/Button';
import type { IconComponent } from '@/components/icons';

export interface ActionItem {
  key: string;
  label: string;
  icon: IconComponent;
  type?: ButtonType;
  loading?: boolean;
}

/** Vertical list of action buttons. */
export function ActionList<T extends ActionItem>({
  actions,
  onSelect,
}: {
  actions: T[];
  onSelect: (action: T) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5 p-2">
      {actions.map((action, index) => (
        <Button
          key={`${action.key}-${index}`}
          type={action.type}
          icon={action.icon}
          loading={action.loading}
          plain
          className="ml-0 h-auto min-h-8 w-full justify-start whitespace-normal py-1.5 text-left leading-snug"
          onClick={() => onSelect(action)}
        >
          {action.label}
        </Button>
      ))}
    </div>
  );
}
