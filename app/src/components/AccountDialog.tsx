import { useState } from 'react';
import { useApp } from '../store/AppContext';
import { Icon } from './Icon';
import { Modal } from './Modal';

interface AccountDialogProps {
  open: boolean;
  onClose: () => void;
}

export function AccountDialog({ open, onClose }: AccountDialogProps) {
  const { user, syncStatus, syncLabel, serverAvailable, logout } = useApp();
  const [busy, setBusy] = useState(false);

  const handleLogout = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await logout();
    } finally {
      setBusy(false);
    }
    onClose();
  };

  const statusIcon = syncStatus === 'offline' || !serverAvailable ? 'cloudOff' : 'cloud';

  return (
    <Modal open={open} onClose={onClose} title="Account" eyebrow="LOCAL ACCOUNT · アカウント" size="sm">
      <div className="account-dialog">
        <div className="account-dialog__who">
          <span className="account-dialog__avatar" aria-hidden="true">
            <Icon name="user" size={22} />
          </span>
          <div>
            <p className="account-dialog__name">{user?.username ?? 'Guest'}</p>
            <p className="account-dialog__meta">
              {user ? 'Signed in on this browser' : 'Playing as a guest — saved only in this browser'}
            </p>
          </div>
        </div>

        <p className="account-dialog__sync" data-sync-status={syncStatus}>
          <Icon name={statusIcon} size={16} /> {syncLabel}
        </p>

        <p className="account-dialog__text">
          {user
            ? 'Lesson progress, scores and any lesson in progress are saved to the local Nihongo Quest server on this computer, and cached here so the app keeps working offline.'
            : 'Log in or create a local account to save your progress on the local server and pick up where you left off from any browser on this computer.'}
        </p>

        <div className="modal-actions">
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            Close
          </button>
          {user && (
            <button type="button" className="btn btn--danger-outline" onClick={() => void handleLogout()} disabled={busy}>
              <Icon name="logout" size={17} /> {busy ? 'Logging out…' : 'Log out'}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
