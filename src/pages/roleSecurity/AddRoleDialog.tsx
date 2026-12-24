import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/base/Button';
import { Dialog } from '@/components/base/Dialog';
import { FormItem } from '@/components/base/FormItem';
import { useIsMobile } from '@/hooks/useMediaQuery';

const schema = z.object({ name: z.string().trim().min(1), description: z.string() });
type NewRole = z.infer<typeof schema>;

interface AddRoleDialogProps {
  open: boolean;
  onClose: () => void;
  /** Returns false when the role was not added; the dialog then stays open. */
  onAdd: (name: string, description: string) => boolean;
}

export function AddRoleDialog({ open, onClose, onAdd }: AddRoleDialogProps) {
  const isMobile = useIsMobile();
  const { register, handleSubmit, control, reset } = useForm<NewRole>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', description: '' },
  });
  const name = useWatch({ control, name: 'name' });
  const add = handleSubmit((role) => {
    if (!onAdd(role.name, role.description)) return;
    reset();
    onClose();
  });
  const layout = {
    labelPosition: isMobile ? 'top' : 'right',
    labelWidth: isMobile ? '100%' : '120px',
  } as const;

  return (
    <Dialog
      open={open}
      title="Add New Role"
      width={isMobile ? '92%' : '500px'}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" disabled={!name.trim()} onClick={() => void add()}>
            Add Role
          </Button>
        </>
      }
    >
      <form className="el-form el-form--default" onSubmit={(event) => event.preventDefault()}>
        <FormItem label="Role Name" htmlFor="new-role-name" {...layout}>
          <div className="el-input">
            <div className="el-input__wrapper">
              <input
                id="new-role-name"
                type="text"
                autoComplete="off"
                placeholder="Enter role name"
                className="el-input__inner"
                {...register('name')}
              />
            </div>
          </div>
        </FormItem>
        <FormItem label="Description" htmlFor="new-role-description" className="mb-0" {...layout}>
          <div className="el-textarea">
            <textarea
              id="new-role-description"
              rows={3}
              placeholder="Enter role description"
              className="el-textarea__inner"
              {...register('description')}
            />
          </div>
        </FormItem>
      </form>
    </Dialog>
  );
}
