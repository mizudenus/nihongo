import { useApp } from '../store/AppContext';
import { Icon } from './Icon';
import { Modal } from './Modal';

/**
 * Shown after signing in to an account that already has server progress while this
 * browser also holds different local progress. Server progress stays active unless
 * the learner explicitly chooses to restore the browser backup.
 */
export function BackupDialog() {
  const { backupNotice, keepBackup, restoreBackup, user } = useApp();
  return (
    <Modal
      open={backupNotice !== null}
      onClose={keepBackup}
      title="Use progress from this browser?"
      eyebrow="LOCAL BACKUP FOUND"
      size="md"
    >
      <div className="confirm backup-dialog">
        <div className="confirm__icon" aria-hidden="true">
          <Icon name="cloud" size={26} />
        </div>
        <p>
          {user ? `Signed in as ${user.username}. ` : ''}Your account already has saved progress, so that progress is
          loaded. The different progress that was in this browser has been kept as a local backup.
        </p>
        <p className="confirm__note">
          Keep account progress to stay on your account’s saved state — the browser backup stays stored locally. Or
          replace the account’s progress with the browser backup.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn--ghost" onClick={keepBackup}>
            Keep account progress
          </button>
          <button type="button" className="btn btn--primary" onClick={restoreBackup}>
            <Icon name="reset" size={16} /> Use browser progress
          </button>
        </div>
      </div>
    </Modal>
  );
}
