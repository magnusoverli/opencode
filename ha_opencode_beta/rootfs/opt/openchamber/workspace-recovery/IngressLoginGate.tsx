import React from 'react';
import { probeIngress } from '@/lib/workspaceRecovery';

// Never grant access here. A valid ingress can still need OpenChamber's own
// password when LAN access is enabled. A stale ingress cannot submit one.
export function IngressLoginGate({ children }: { children: React.ReactNode }) {
  const base = window.location.pathname.match(/^\/api\/hassio_ingress\/[^/]+/)?.[0];
  const [status, setStatus] = React.useState<'checking' | 'expired' | 'available' | 'unknown'>('checking');
  React.useEffect(() => {
    if (!base) return;
    let active = true;
    void probeIngress(base, window.fetch.bind(window)).then(result => {
      if (active) setStatus(result);
    });
    return () => { active = false; };
  }, [base]);
  if (!base || status === 'available') return <>{children}</>;
  if (status === 'checking') return <p role="status">Checking Home Assistant connection…</p>;
  return (
    <div role="alert" className="max-w-xs text-center">
      <h1 className="text-xl font-semibold">
        {status === 'expired' ? 'Home Assistant session expired' : 'Home Assistant connection unavailable'}
      </h1>
      <p>Reopen OpenCode from the Home Assistant sidebar to reconnect.</p>
    </div>
  );
}
