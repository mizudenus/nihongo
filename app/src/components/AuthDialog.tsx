import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useApp } from '../store/AppContext';
import { Icon } from './Icon';
import { Modal } from './Modal';

interface AuthDialogProps {
  open: boolean;
  mode: 'login' | 'register';
  onModeChange: (mode: 'login' | 'register') => void;
  onClose: () => void;
}

const USERNAME_PATTERN = /^[A-Za-z0-9_.-]{3,24}$/;

export function AuthDialog({ open, mode, onModeChange, onClose }: AuthDialogProps) {
  const { login, register } = useApp();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const usernameRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);

  useLayoutEffect(() => {
    if (!open) return;
    setUsername('');
    setPassword('');
    setError(null);
    setBusy(false);
    busyRef.current = false;
  }, [open]);

  useEffect(() => {
    setError(null);
  }, [mode]);

  const switchMode = (next: 'login' | 'register') => {
    if (busyRef.current || next === mode) return;
    setPassword('');
    setError(null);
    onModeChange(next);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busyRef.current) return;
    const name = username.trim();
    if (!USERNAME_PATTERN.test(name)) {
      setError('Username must be 3–24 characters using letters, numbers, dots, dashes or underscores.');
      return;
    }
    if (mode === 'register' && password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (mode === 'login' && password.length === 0) {
      setError('Enter your password.');
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = mode === 'login' ? await login(name, password) : await register(name, password);
      if (result.ok) {
        setPassword('');
        onClose();
      } else {
        setError(result.error ?? 'Something went wrong. Please try again.');
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const close = () => {
    if (busyRef.current) return;
    setPassword('');
    onClose();
  };

  const isLogin = mode === 'login';

  return (
    <Modal open={open} onClose={close} title={isLogin ? 'Log in' : 'Create account'} eyebrow="LOCAL ACCOUNT · アカウント" size="sm">
      <div className="auth">
        <div className="auth__modes" role="group" aria-label="Account action">
          <button
            type="button"
            className={`auth__mode ${isLogin ? 'is-active' : ''}`}
            aria-pressed={isLogin}
            onClick={() => switchMode('login')}
            disabled={busy}
          >
            Log in
          </button>
          <button
            type="button"
            className={`auth__mode ${!isLogin ? 'is-active' : ''}`}
            aria-pressed={!isLogin}
            onClick={() => switchMode('register')}
            disabled={busy}
          >
            Create account
          </button>
        </div>

        <p className="auth__lead">
          {isLogin
            ? 'Sign in to pick up your lessons, XP and any lesson in progress right where you stopped. If this account already has progress, that saved progress loads.'
            : 'Create an account stored only on this computer. Your current progress in this browser moves into the new account automatically.'}
        </p>

        <form className="auth__form" onSubmit={submit} noValidate>
          <div className="field">
            <label className="field__label" htmlFor="auth-username">
              Username
            </label>
            <input
              id="auth-username"
              ref={usernameRef}
              className="field__input"
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={24}
              disabled={busy}
              aria-describedby="auth-username-hint"
              required
            />
            <p id="auth-username-hint" className="field__hint">
              3–24 characters: letters, numbers, dots, dashes or underscores.
            </p>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="auth-password">
              Password
            </label>
            <input
              id="auth-password"
              className="field__input"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              maxLength={200}
              disabled={busy}
              aria-describedby="auth-password-hint"
              required
            />
            <p id="auth-password-hint" className="field__hint">
              {isLogin ? 'Enter your account password.' : 'At least 8 characters. Stored securely as a salted hash.'}
            </p>
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <div className="modal-actions">
            <button type="button" className="btn btn--ghost" onClick={close} disabled={busy}>
              Not now
            </button>
            <button type="submit" className="btn btn--primary" disabled={busy}>
              {busy ? (
                isLogin ? (
                  'Logging in…'
                ) : (
                  'Creating account…'
                )
              ) : (
                <>
                  <Icon name="user" size={17} />
                  {isLogin ? 'Log in & continue' : 'Create account & continue'}
                </>
              )}
            </button>
          </div>
        </form>

        <p className="auth__note">
          <Icon name="info" size={14} /> Accounts live only on this computer. You can also close this and keep playing
          as a guest.
        </p>
      </div>
    </Modal>
  );
}
