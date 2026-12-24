import { Button } from '@/components/base/Button';
import { StatusPage } from '@/components/common/StatusPage';
import { WarningFilled } from '@/components/icons';

/** A screen could not be loaded or drawn. Details are in the log, not on screen. */
export const UnexpectedError = () => (
  <StatusPage title="Something went wrong" tone="danger" icon={WarningFilled}>
    <p>This page could not be displayed. Please reload it and try again.</p>
    <Button size="small" onClick={() => window.location.reload()}>
      Reload
    </Button>
  </StatusPage>
);
