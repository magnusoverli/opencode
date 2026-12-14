
// Appended to the pinned useRouter test suite to use its real stores and history.
test('a delayed session list cannot put a recovered historical URL back', async () => {
  let release!: () => void;
  const paused = new Promise<void>(resolve => { release = resolve; });
  const original = useGlobalSessionsStore.getState().loadSessions;
  let loading = false;
  useGlobalSessionsStore.setState({ hasLoaded: false, loadSessions: async () => {
    loading = true;
    await paused;
    return { activeSessions: [session('previous')], archivedSessions: [] };
  } });
  try {
    await act(async () => root.render(<Harness />));
    expect(loading).toBe(true);
    await act(async () => root.render(null));
    useSessionUIStore.getState().openNewSessionDraft({ target: 'project', directoryOverride: '/project' });
    replaceURL('/');
    await act(async () => { release(); await paused; });
    expect(window.location.search).toBe('');
  } finally {
    release();
    useGlobalSessionsStore.setState({ loadSessions: original });
  }
});
