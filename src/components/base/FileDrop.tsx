import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { cx } from '@/utils/cx';

interface FileDropProps {
  /** One extension, e.g. ".zip". Limits the file picker and filters dropped files. */
  accept: string;
  label: string;
  onFile: (file: File) => void;
  children: ReactNode;
}

/** Drop zone that also opens the file picker. */
export function FileDrop({ accept, label, onFile, children }: FileDropProps) {
  const input = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const browse = () => {
    // Allows choosing the same file again
    if (input.current) input.current.value = '';
    input.current?.click();
  };
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragOver(false);
    const file = [...event.dataTransfer.files].find((entry) => entry.name.toLowerCase().endsWith(accept));
    if (file) onFile(file);
  };
  return (
    <div className="w-full">
      <div
        role="button"
        tabIndex={0}
        aria-label={label}
        className="el-upload el-upload--text is-drag"
        onClick={browse}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
          event.preventDefault();
          browse();
        }}
      >
        <div
          className={cx('el-upload-dragger', dragOver && 'is-dragover')}
          onDrop={onDrop}
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            setDragOver(false);
          }}
        >
          {children}
        </div>
        <input
          ref={input}
          type="file"
          accept={accept}
          className="el-upload__input"
          aria-label={label}
          tabIndex={-1}
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onFile(file);
          }}
        />
      </div>
    </div>
  );
}
