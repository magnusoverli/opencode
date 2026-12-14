// Fail closed on pinned-source drift; install before compiling either web surface.
const fs = require('node:fs');
const path = require('node:path');

function patchWorkspaceRecovery(root) {
  const edits = [
    ['packages/ui/src/main.tsx',
      '            <App apis={runtimeAPIs} />',
      '            <WorkspaceRecoveryGate><App apis={runtimeAPIs} /></WorkspaceRecoveryGate>'],
    ['packages/ui/src/apps/renderMobileApp.tsx',
      '  const app = <FireworksProvider><MobileApp apis={resolvedApis} /></FireworksProvider>;',
      '  const mobileApp = <FireworksProvider><MobileApp apis={resolvedApis} /></FireworksProvider>;\n  const app = isNativeShell ? mobileApp : <WorkspaceRecoveryGate>{mobileApp}</WorkspaceRecoveryGate>;'],
  ];
  const files = new Map();
  // The router awaits the global session list during cold-link navigation.
  // Recovery can unmount it and clear the URL while that read is in flight.
  const router = 'packages/ui/src/hooks/useRouter.ts';
  const routerSource = fs.readFileSync(path.join(root, router), 'utf8').replace(/\r\n/g, '\n');
  const init = '  const initializedRef = React.useRef(false);';
  const apply = '        await applyRouteState(request.route, request.handoff, request.initial);';
  if (routerSource.split(init).length !== 2 || routerSource.split(apply).length !== 2 ||
      routerSource.includes('routerMounted')) {
    throw new Error('Unexpected workspace recovery source: ' + router);
  }
  files.set(router, routerSource.replace(init, `${init}
  const routerMounted = React.useRef(false);
  React.useEffect(() => {
    routerMounted.current = true;
    return () => { routerMounted.current = false; };
  }, []);`).replace(apply, `${apply}
        if (!routerMounted.current) break;`));
  for (const [file, before, after] of edits) {
    const source = fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
    if (source.split(before).length !== 2 || source.includes('WorkspaceRecoveryGate')) {
      throw new Error(`Unexpected workspace recovery source: ${file}`);
    }
    files.set(file, "import { WorkspaceRecoveryGate } from '@/components/auth/WorkspaceRecoveryGate';\n" + source.replace(before, after));
  }
  // The desktop and mobile web clients share this password gate. Keep the
  // authenticated branch intact; only change what a locked session displays.
  const auth = 'packages/ui/src/components/auth/SessionAuthGate.tsx';
  const source = fs.readFileSync(path.join(root, auth), 'utf8').replace(/\r\n/g, '\n');
  const locked = "  if (state === 'locked') {\n    return (\n      <AuthShell>";
  const end = "      </AuthShell>\n    );\n  }\n\n  if (!homeChecked";
  if (source.split(locked).length !== 2 || source.split(end).length !== 2 || source.includes('IngressLoginGate')) {
    throw new Error('Unexpected OpenChamber login gate');
  }
  files.set(auth, "import { IngressLoginGate } from './IngressLoginGate';\n" + source
    .replace(locked, locked + '\n        <IngressLoginGate>')
    .replace(end, '        </IngressLoginGate>\n' + end));
  for (const [name, target] of [
    ['IngressLoginGate.tsx', 'packages/ui/src/components/auth/IngressLoginGate.tsx'],
    ['WorkspaceRecoveryGate.tsx', 'packages/ui/src/components/auth/WorkspaceRecoveryGate.tsx'],
    ['workspaceRecovery.ts', 'packages/ui/src/lib/workspaceRecovery.ts'],
  ]) {
    if (fs.existsSync(path.join(root, target))) throw new Error(`Workspace recovery already exists: ${target}`);
    files.set(target, fs.readFileSync(path.join(__dirname, 'workspace-recovery', name), 'utf8'));
  }
  for (const [file, source] of files) fs.writeFileSync(path.join(root, file), source);
}
module.exports = { patchWorkspaceRecovery };
if (require.main === module) patchWorkspaceRecovery(process.argv[2]);
