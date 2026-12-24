import { Button } from '@/components/base/Button';
import { Dialog } from '@/components/base/Dialog';
import { FormItem } from '@/components/base/FormItem';
import { Select } from '@/components/base/Select';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { useRetained } from '@/hooks/useRetained';
import type { MoveForm } from './useMoveFlow';

interface MoveDialogProps {
  /** null = closed */
  form: MoveForm | null;
  moving: boolean;
  onChange: (form: MoveForm) => void;
  onSubmit: () => void;
  onClose: () => void;
}

export function MoveDialog({ form: current, moving, onChange, onSubmit, onClose }: MoveDialogProps) {
  const isMobile = useIsMobile();
  const form = useRetained(current);
  return (
    <Dialog
      open={current !== null}
      title="Move eWorksheet"
      width={isMobile ? '92vw' : '400px'}
      onClose={onClose}
      footer={
        <>
          <Button disabled={moving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="primary" loading={moving} disabled={!form?.targetSetId} onClick={onSubmit}>
            OK
          </Button>
        </>
      }
    >
      {form && (
        <form
          className="el-form el-form--default el-form--label-top"
          onSubmit={(event) => event.preventDefault()}
        >
          <FormItem label="Move To:" labelPosition="top" required className="mb-0">
            <Select
              label="Move To"
              placeholder="-- Select Folder --"
              className="w-full"
              disabled={moving}
              value={form.targetSetId}
              options={form.folders.map(({ setId, setName }) => ({ value: setId, label: setName }))}
              onChange={(targetSetId) => onChange({ ...form, targetSetId })}
            />
          </FormItem>
        </form>
      )}
    </Dialog>
  );
}
