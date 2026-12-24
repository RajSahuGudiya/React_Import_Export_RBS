import { useState } from 'react';
import { Icon } from '@/components/base/Icon';
import { MessageBox } from '@/components/base/MessageBox';
import { CircleCloseFilled, InfoFilled, SuccessFilled, WarningFilled } from '@/components/icons';
import {
  isTruncated,
  useStatusMessageStore,
  visibleStatusMessage,
  type StatusType,
} from '@/store/statusMessageStore';
import { cx } from '@/utils/cx';

const TONES = {
  success: { icon: SuccessFilled, className: 'bg-success/12 text-success', label: 'Success' },
  info: { icon: InfoFilled, className: 'bg-primary/12 text-primary', label: 'Information' },
  warning: { icon: WarningFilled, className: 'bg-warning/12 text-warning', label: 'Warning' },
  error: { icon: CircleCloseFilled, className: 'bg-danger/12 text-danger', label: 'Error' },
};

/** Status pill in the header; a long text can be opened in a dialog. */
export function StatusMessage() {
  const { message, type } = useStatusMessageStore();
  // The pill can disappear while the dialog is open, so the dialog keeps its own copy
  const [details, setDetails] = useState<{ message: string; type: StatusType } | null>(null);
  const [open, setOpen] = useState(false);
  const tone = details && TONES[details.type];
  const close = () => setOpen(false);

  return (
    <>
      {message && (
        <div
          role="status"
          className={cx(
            'inline-flex min-w-0 max-w-[min(620px,56vw)] items-center gap-2 rounded-full px-3 py-1 font-semibold max-sm:max-w-[44vw]',
            TONES[type].className,
          )}
        >
          <span className="min-w-0 truncate">{visibleStatusMessage(message)}</span>
          {isTruncated(message) && (
            <button
              type="button"
              className="shrink-0 cursor-pointer border-0 bg-transparent p-0 font-bold text-fg underline hover:opacity-75"
              onClick={() => {
                setDetails({ message, type });
                setOpen(true);
              }}
            >
              Show More
            </button>
          )}
        </div>
      )}
      <MessageBox
        open={open}
        title=""
        label={tone?.label}
        confirmText="Close"
        onConfirm={close}
        onCancel={close}
        className="status-message-dialog"
      >
        {details && tone && (
          <div className="flex items-start gap-3 text-fg">
            <span className={cx('grid size-10 shrink-0 place-items-center rounded-full', tone.className)}>
              <Icon icon={tone.icon} size={20} />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="mb-1 text-lg font-semibold">{tone.label}</p>
              <p className="max-h-[50vh] overflow-y-auto whitespace-pre-line break-words leading-relaxed text-fg-muted">
                {details.message}
              </p>
            </div>
          </div>
        )}
      </MessageBox>
    </>
  );
}
