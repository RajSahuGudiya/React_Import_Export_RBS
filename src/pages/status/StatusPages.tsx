import { useEffect, useState } from 'react';
import { Button } from '@/components/base/Button';
import { StatusPage } from '@/components/common/StatusPage';
import { CircleCloseFilled, Clock, Compass, Document, Link, Lock } from '@/components/icons';

export const NotFound = () => (
  <StatusPage title="Page Not Found" code="404" tone="info" icon={Compass}>
    <p>The page you are trying to access does not exist.</p>
  </StatusPage>
);

export const MissingParams = () => (
  <StatusPage title="Missing Required Parameters" tone="warning" icon={Link}>
    <p>Please access this page using a valid URL.</p>
  </StatusPage>
);

export const AccessDenied = () => (
  <StatusPage title="Access Denied" code="403" tone="danger" icon={Lock}>
    <p>You do not have permission to access this resource.</p>
  </StatusPage>
);

export const PropertiesNotFound = () => (
  <StatusPage title="Properties are not found" tone="warning" icon={Document}>
    <p>
      Required values are missing from <strong className="text-fg">Properties</strong>.
    </p>
    <p className="text-fg-subtle">Please add the required properties and reload the page.</p>
  </StatusPage>
);

export const PageExpired = () => (
  <StatusPage title="Page Expired" code="410" tone="danger" icon={CircleCloseFilled}>
    <p>This page has expired or is no longer available. Please reopen it and try again.</p>
    <Button size="small" onClick={() => window.location.reload()}>
      Reload
    </Button>
  </StatusPage>
);

const REDIRECT_AFTER_SECONDS = 10;

/** Counts down, then opens the main application at the root of this host. */
export function InvalidSession() {
  const [seconds, setSeconds] = useState(REDIRECT_AFTER_SECONDS);
  useEffect(() => {
    if (seconds <= 0) {
      window.location.href = window.location.origin;
      return undefined;
    }
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  return (
    <StatusPage title="Invalid Session" tone="warning" icon={Clock}>
      <p>
        Your session has expired or is invalid.
        <br />
        You will be redirected in <strong className="text-fg">{seconds}</strong> seconds.
      </p>
      <p className="text-fg-subtle">Please reopen the application using a valid link.</p>
    </StatusPage>
  );
}
