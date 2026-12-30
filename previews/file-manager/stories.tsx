import ProjectFiles from './index';
import Intake from './intake';
import ClientPortal from './portal';
export default [
  {
    name: 'Project files',
    render: ProjectFiles,
    prompt:
      'Use FileManager from @kit/file-manager with a complete authorized project tree. Wire uploads to private storage, show progress, and reauthorize moves and sharing with captured revisions. Reconcile uncertain saves by request ID.',
  },
  {
    name: 'Client portal',
    render: ClientPortal,
    prompt:
      'Build a read-only deliverables browser using FileManager from @kit/file-manager with defaultView="grid" and renderPreview. Load only client-authorized files, scope by tenant, viewer and access revision and omit mutation callbacks.',
  },
  {
    name: 'Upload and rename',
    render: Intake,
    prompt:
      'Use FileManager from @kit/file-manager with a writable folder that accepts only uploads. Allow per-file rename, recheck destination and source revisions on the server and test denied folder creation.',
  },
];
