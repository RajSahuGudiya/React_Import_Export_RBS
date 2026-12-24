import { Link } from 'react-router';
import { Button } from '@/components/base/Button';
import { confirmAction } from '@/store/confirmStore';
import { toast } from '@/store/toastStore';
import { demoDatabase } from './demoDatabase';
import { DEMO_LINKS } from './demoSession';

/** Start page of demo mode. In production the main application opens the screens with these links. */
export function DemoHome() {
  const reset = async () => {
    const confirmed = await confirmAction({
      title: 'Reset Demo Data',
      message: 'Restore the original demo data? Your demo changes will be lost.',
      confirmText: 'Reset',
    });
    if (!confirmed) return;
    demoDatabase.reset();
    toast.success('Demo data restored');
  };
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3 p-6">
      <h2 className="text-display font-semibold text-fg">Demo mode</h2>
      <p className="text-fg-muted">All data is local to this browser. Nothing is sent to a server.</p>
      <nav aria-label="Demo screens" className="grid gap-2 sm:grid-cols-2">
        {DEMO_LINKS.map(({ title, description, to }) => (
          <Link
            key={title}
            to={to}
            className="block rounded-card border border-line bg-surface p-4 no-underline shadow-card hover:bg-surface-hover"
          >
            <span className="block text-title font-semibold text-primary">{title}</span>
            <span className="text-fg-muted">{description}</span>
          </Link>
        ))}
      </nav>
      <div>
        <Button size="small" onClick={() => void reset()}>
          Reset demo data
        </Button>
      </div>
    </div>
  );
}
