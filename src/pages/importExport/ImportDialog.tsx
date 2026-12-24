import { Button } from '@/components/base/Button';
import { Dialog } from '@/components/base/Dialog';
import { FileDrop } from '@/components/base/FileDrop';
import { Icon } from '@/components/base/Icon';
import { ProgressBar } from '@/components/base/ProgressBar';
import { Ellipsis } from '@/components/common/Ellipsis';
import {
  Check,
  CircleCheckFilled,
  CircleCloseFilled,
  Close,
  Files,
  InfoFilled,
  Loading,
  Upload,
  UploadFilled,
} from '@/components/icons';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { cx } from '@/utils/cx';
import type { ImportState } from './useImportFlow';

interface ImportDialogProps {
  open: boolean;
  /** Action label, e.g. "Import Folder" */
  label: string;
  /** Item the import goes into; empty for a new application */
  targetName: string;
  state: ImportState;
  onFile: (file: File | null) => void;
  onUpload: () => void;
  onImport: () => void;
  onClose: () => void;
  onClosed: () => void;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** How the chosen file and the step message look. */
function appearance({ step, failed }: ImportState) {
  const waiting = {
    text: '',
    icon: InfoFilled,
    box: 'bg-primary/10 text-primary',
    tile: 'bg-primary/12 text-primary',
  };
  const busy = { ...waiting, icon: Loading, box: 'bg-surface-muted text-fg-muted' };
  if (failed) {
    return {
      status: 'Failed',
      text: 'font-medium text-danger',
      icon: CircleCloseFilled,
      box: 'bg-danger/10 text-danger',
      tile: 'bg-danger/12 text-danger',
    };
  }
  const success = 'bg-success/12 text-success';
  switch (step) {
    case 'uploading':
      return { ...busy, status: 'Uploading…' };
    case 'importing':
      return { ...busy, status: 'Importing…', tile: success };
    case 'uploaded':
      return {
        status: 'Uploaded',
        text: 'font-medium text-success',
        icon: CircleCheckFilled,
        box: 'bg-success/10 text-success',
        tile: success,
      };
    default:
      return { ...waiting, status: 'Ready to upload' };
  }
}

/** Two steps with one primary button: upload the .zip, then import it. */
export function ImportDialog({
  open,
  label,
  targetName,
  state,
  onFile,
  onUpload,
  onImport,
  onClose,
  onClosed,
}: ImportDialogProps) {
  const isMobile = useIsMobile();
  const { file, step, failed, progress, message } = state;
  const uploaded = step === 'uploaded' || step === 'importing';
  const busy = step === 'uploading' || step === 'importing';
  const look = appearance(state);
  // Action labels already start with "Import"
  const itemLabel = label.replace(/^import\s+/i, '');

  return (
    <Dialog
      open={open}
      onClose={onClose}
      onClosed={onClosed}
      showClose={!busy}
      width={isMobile ? '88vw' : '480px'}
      className="ui-import-dialog"
      header={
        <div className="flex items-center gap-3 pr-6">
          <span className="grid size-10 shrink-0 place-items-center rounded-control bg-primary/12 text-primary">
            <Icon icon={UploadFilled} size={20} />
          </span>
          <div className="min-w-0">
            <h3 className="text-title font-semibold text-fg">Import {itemLabel}</h3>
            <p className="truncate text-fg-muted">
              {targetName && (
                <>
                  Into <span className="font-medium text-fg">{targetName}</span>
                </>
              )}
            </p>
          </div>
        </div>
      }
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          {uploaded ? (
            <Button
              type="success"
              className="ml-0 min-w-28"
              icon={Check}
              loading={step === 'importing'}
              onClick={onImport}
            >
              {step === 'importing' ? 'Importing…' : 'Import'}
            </Button>
          ) : (
            <Button
              type="primary"
              className="ml-0 min-w-28"
              icon={Upload}
              loading={step === 'uploading'}
              disabled={!file || busy}
              onClick={onUpload}
            >
              {step === 'uploading' ? 'Uploading…' : 'Upload'}
            </Button>
          )}
        </div>
      }
    >
      {file ? (
        <div className="rounded-card border border-line bg-surface-muted p-3">
          <div className="flex items-center gap-3">
            <span className={cx('grid size-10 shrink-0 place-items-center rounded-control', look.tile)}>
              <Icon icon={Files} size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <Ellipsis text={file.name} className="font-medium text-fg" />
              <p className="text-fg-muted">
                {formatSize(file.size)} · <span className={look.text}>{look.status}</span>
              </p>
            </div>
            {!uploaded && !busy && (
              <button
                type="button"
                aria-label="Remove file"
                title="Remove file"
                onClick={() => onFile(null)}
                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-fg-muted hover:bg-surface-hover hover:text-danger"
              >
                <Icon icon={Close} size={16} />
              </button>
            )}
          </div>
          {(uploaded || busy || failed) && (
            <ProgressBar
              label="Import progress"
              percentage={progress}
              status={failed ? 'exception' : step === 'uploaded' ? 'success' : ''}
              className="mt-3"
            />
          )}
        </div>
      ) : (
        <FileDrop accept=".zip" label="Choose a .zip file" onFile={onFile}>
          <div className="flex flex-col items-center gap-2 py-2">
            <span className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
              <Icon icon={UploadFilled} size={24} />
            </span>
            <p className="font-medium text-fg">Drop your files here</p>
            <p className="text-fg-muted">
              or <span className="font-semibold text-primary">browse files</span>
            </p>
            <p className="text-fg-subtle">Only .zip files are accepted</p>
          </div>
        </FileDrop>
      )}
      {message && (
        <div role="status" className={cx('mt-3 flex items-start gap-2 rounded-control px-3 py-2', look.box)}>
          <Icon icon={look.icon} className={cx('mt-0.5 shrink-0', busy && 'animate-spin')} />
          <span className="break-words">{message}</span>
        </div>
      )}
    </Dialog>
  );
}
