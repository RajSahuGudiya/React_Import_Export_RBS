import type { ReactNode } from 'react';
import { Button } from '@/components/base/Button';
import { Dialog } from '@/components/base/Dialog';
import { Input } from '@/components/base/Input';
import { Select } from '@/components/base/Select';
import { Badge } from '@/components/common/Badge';
import { nodeTypeLabel } from '@/constants/nodeTypeLabels';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { useRetained } from '@/hooks/useRetained';
import type { CopyForm } from './useMakeCopyFlow';

interface MakeCopyDialogProps {
  /** null = closed */
  form: CopyForm | null;
  /** Names of all applications */
  applications: string[];
  onChange: (form: CopyForm) => void;
  onSubmit: () => void;
  onClose: () => void;
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid grid-cols-[minmax(0,145px)_minmax(0,1fr)] items-center gap-3">
    <span className="min-w-0 truncate text-sm text-fg">{label}</span>
    <div className="min-w-0">{children}</div>
  </div>
);

export function MakeCopyDialog({
  form: current,
  applications,
  onChange,
  onSubmit,
  onClose,
}: MakeCopyDialogProps) {
  const isMobile = useIsMobile();
  const form = useRetained(current);
  const isWorkflowType = form?.node.type === 'WORKFLOWTYPE';
  const incomplete = !form?.name.trim() || (isWorkflowType && !form.targetApplication.trim());
  const nameLabel = `New ${nodeTypeLabel(form?.node.type ?? 'APPLICATION')} Name`;

  return (
    <Dialog
      open={current !== null}
      onClose={onClose}
      width={isMobile ? '92vw' : '420px'}
      title={isWorkflowType ? 'Make a Copy Workflow Type' : 'Make a Copy'}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" disabled={incomplete} onClick={onSubmit}>
            {isWorkflowType ? 'Make a Copy' : 'Create Copy'}
          </Button>
        </>
      }
    >
      {form && (
        <div className="grid gap-3">
          {isWorkflowType && (
            <Row label="Copy To Application">
              <Select
                label="Copy To Application"
                placeholder="Select application"
                className="copy-workflow-select w-full"
                popperClassName="copy-workflow-select-popper"
                clearable
                filterable
                options={applications.map((name) => ({ value: name, label: name }))}
                value={form.targetApplication || null}
                onChange={(name) => onChange({ ...form, targetApplication: name ?? '' })}
              />
            </Row>
          )}
          <Row label={nameLabel}>
            <Input
              aria-label={nameLabel}
              placeholder="Enter a name for the copy"
              className="copy-workflow-input"
              clearable
              value={form.name}
              onValueChange={(name) => onChange({ ...form, name })}
              onEnter={onSubmit}
            />
          </Row>
          <Row label="Copying">
            <Badge text={form.node.label} type="info" size="default" />
          </Row>
        </div>
      )}
    </Dialog>
  );
}
