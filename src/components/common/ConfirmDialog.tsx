import { Button, type ButtonType } from '@/components/base/Button';
import { Dialog } from '@/components/base/Dialog';
import { Icon } from '@/components/base/Icon';
import { WarningFilled } from '@/components/icons';
import { useIsMobile } from '@/hooks/useMediaQuery';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmText: string;
  cancelText?: string;
  confirmType?: ButtonType;
  /** Confirming is in progress: buttons are blocked. */
  loading?: boolean;
  /** False hides the X, so one of the buttons must be used. */
  closable?: boolean;
  width?: string;
  onConfirm: () => void;
  /** Cancel button or X. */
  onCancel: () => void;
}

/** Question whose answer continues a running operation (override, replace, stay signed in). */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmText,
  cancelText = 'Cancel',
  confirmType = 'warning',
  loading,
  closable = true,
  width = '440px',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const isMobile = useIsMobile();
  return (
    <Dialog
      open={open}
      title={title}
      width={isMobile ? '92vw' : width}
      showClose={closable && !loading}
      onClose={onCancel}
      footer={
        <>
          <Button disabled={loading} onClick={onCancel}>
            {cancelText}
          </Button>
          <Button type={confirmType} loading={loading} onClick={onConfirm}>
            {confirmText}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-warning/12 text-warning">
          <Icon icon={WarningFilled} size={18} />
        </span>
        <p className="pt-2 leading-relaxed text-fg">{message}</p>
      </div>
    </Dialog>
  );
}
