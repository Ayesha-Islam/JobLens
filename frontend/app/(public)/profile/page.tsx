'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Shield,
  Trash2,
  User,
} from 'lucide-react';
import { changePassword, deleteAccount, getCurrentUser, updateProfile } from '@/lib/api';
import { Button } from '@/components/ui/button';

type SessionWithBackendToken = {
  backendToken?: string;
};

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      <button
        onClick={() => setOpen((value) => !value)}
        className="w-full flex items-center gap-2.5 px-4 py-3 border-b border-border hover:bg-accent/50 transition-colors"
      >
        <span className="text-muted-foreground">{icon}</span>
        <h2 className="text-sm font-semibold text-foreground flex-1 text-left">{title}</h2>
        <ChevronDown
          size={16}
          className={`text-muted-foreground transition-transform duration-200 ${
            open ? 'rotate-180' : 'rotate-0'
          }`}
        />
      </button>
      {open && <div className="divide-y divide-border">{children}</div>}
    </div>
  );
}

function SettingRow({
  label,
  description,
  action,
}: {
  label: string;
  description?: string;
  action: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm text-foreground">{label}</p>
        {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
      </div>
      <div className="flex-shrink-0">{action}</div>
    </div>
  );
}

function Notice({ tone, children }: { tone: 'success' | 'error'; children: React.ReactNode }) {
  const classes =
    tone === 'success'
      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
      : 'border-destructive/30 bg-destructive/10 text-destructive';

  return <p className={`rounded-lg border px-3 py-2 text-xs ${classes}`}>{children}</p>;
}

export default function ProfilePage() {
  const router = useRouter();
  const { data: session, status, update: updateSession } = useSession();

  const [name, setName] = useState('');
  const [savedName, setSavedName] = useState('');
  const [nameSaving, setNameSaving] = useState(false);
  const [nameMessage, setNameMessage] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const [showPw, setShowPw] = useState({ current: false, next: false, confirm: false });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMessage, setPwMessage] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const token = (session as SessionWithBackendToken | null)?.backendToken;
  const email = session?.user?.email ?? '';

  const loadProfile = useCallback(async (authToken: string) => {
    try {
      const response = await getCurrentUser(authToken);
      if (response.success && response.data) {
        const nextName = response.data.name ?? '';
        setName(nextName);
        setSavedName(nextName);
      }
    } catch (error) {
      console.error('Error loading profile:', error);
    }
  }, []);

  useEffect(() => {
    if (status === 'loading') return;

    if (status === 'unauthenticated') {
      router.push('/login');
      return;
    }

    if (token) loadProfile(token);
  }, [loadProfile, router, status, token]);

  const handleSaveName = async () => {
    if (!token) return;

    setNameSaving(true);
    setNameError(null);
    setNameMessage(null);

    try {
      const response = await updateProfile(token, { name });
      if (response.success && response.data) {
        setSavedName(response.data.name);
        setName(response.data.name);
        setNameMessage('Profile updated.');
        await updateSession?.();
      } else {
        setNameError('Failed to update profile.');
      }
    } catch (error) {
      setNameError(error instanceof Error ? error.message : 'Failed to update profile.');
    } finally {
      setNameSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (!token) return;

    if (passwords.next !== passwords.confirm) {
      setPwError('Passwords do not match.');
      return;
    }

    setPwSaving(true);
    setPwError(null);
    setPwMessage(null);

    try {
      const response = await changePassword(token, {
        currentPassword: passwords.current,
        newPassword: passwords.next,
      });

      if (response.success) {
        setPwMessage('Password updated. Signing you out...');
        setPasswords({ current: '', next: '', confirm: '' });
        setTimeout(() => {
          void signOut({ redirect: false }).then(() => {
            router.replace('/login');
            router.refresh();
          });
        }, 1200);
      } else {
        setPwError('Failed to update password.');
      }
    } catch (error) {
      setPwError(error instanceof Error ? error.message : 'Failed to update password.');
    } finally {
      setPwSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!token) return;

    setDeleting(true);
    setDeleteError(null);

    try {
      const response = await deleteAccount(token, { password: deletePassword });
      if (response.success) {
        await signOut({ redirect: false });
        router.replace('/');
        router.refresh();
      } else {
        setDeleteError('Failed to delete account.');
      }
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Failed to delete account.');
    } finally {
      setDeleting(false);
    }
  };

  const pwInput = (key: keyof typeof passwords, placeholder: string) => (
    <div className="relative">
      <input
        type={showPw[key] ? 'text' : 'password'}
        value={passwords[key]}
        onChange={(event) =>
          setPasswords((current) => ({ ...current, [key]: event.target.value }))
        }
        placeholder={placeholder}
        className="w-full bg-muted border border-border rounded-xl px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-ring pr-9"
      />
      <button
        type="button"
        onClick={() => setShowPw((current) => ({ ...current, [key]: !current[key] }))}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
        aria-label={showPw[key] ? 'Hide password' : 'Show password'}
      >
        {showPw[key] ? <EyeOff size={14} /> : <Eye size={14} />}
      </button>
    </div>
  );

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    );
  }

  if (status === 'unauthenticated') return null;

  return (
    <div className="min-h-screen bg-background pt-24 pb-16 px-4">
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="mb-2">
          <h1 className="text-2xl font-bold text-foreground">Profile &amp; settings</h1>
          <p className="text-sm text-muted-foreground mt-1">Manage your account</p>
        </div>

        <Section title="Account" icon={<User size={15} />}>
          <SettingRow
            label="Email address"
            description={email || 'Not set'}
            action={
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Mail size={12} />
                Fixed
              </span>
            }
          />

          <div className="px-4 py-4 space-y-3">
            <p className="text-sm text-foreground">Display name</p>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              placeholder="Your name"
              className="w-full bg-muted border border-border rounded-xl px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-ring"
            />
            {nameError && <Notice tone="error">{nameError}</Notice>}
            {nameMessage && <Notice tone="success">{nameMessage}</Notice>}
            <Button
              onClick={handleSaveName}
              disabled={nameSaving || !name.trim() || name.trim() === savedName}
              className="w-full bg-card border border-border hover:bg-accent text-foreground text-sm disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {nameSaving ? 'Saving...' : 'Save name'}
            </Button>
          </div>
        </Section>

        <Section title="Password" icon={<Lock size={15} />}>
          <div className="px-4 py-4 space-y-3">
            {pwInput('current', 'Current password')}
            {pwInput('next', 'New password (min 8 characters)')}
            {pwInput('confirm', 'Confirm new password')}
            {passwords.next && passwords.confirm && passwords.next !== passwords.confirm && (
              <Notice tone="error">Passwords do not match.</Notice>
            )}
            {pwError && <Notice tone="error">{pwError}</Notice>}
            {pwMessage && <Notice tone="success">{pwMessage}</Notice>}
            <Button
              onClick={handleChangePassword}
              disabled={
                pwSaving ||
                !passwords.current ||
                passwords.next.length < 8 ||
                passwords.next !== passwords.confirm
              }
              className="w-full bg-card border border-border hover:bg-accent text-foreground text-sm disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {pwSaving ? (
                'Updating...'
              ) : (
                <>
                  <Check size={14} />
                  Update password
                </>
              )}
            </Button>
            <p className="text-xs text-muted-foreground">
              Changing your password signs out every session.
            </p>
          </div>
        </Section>

        <Section title="Sessions" icon={<Shield size={15} />}>
          <SettingRow
            label="Sign out"
            description="End this browser session"
            action={
              <Button
                size="sm"
                variant="ghost"
                className="text-xs border border-border"
                onClick={() => {
                  void signOut({ redirect: false }).then(() => {
                    router.replace('/');
                    router.refresh();
                  });
                }}
              >
                Sign out
              </Button>
            }
          />
        </Section>

        <div className="rounded-2xl border border-destructive/20 bg-destructive/5 overflow-hidden">
          <div className="flex items-center gap-2.5 px-4 py-3 border-b border-destructive/10">
            <AlertTriangle size={15} className="text-destructive/70" />
            <h2 className="text-sm font-semibold text-destructive/80">Danger zone</h2>
          </div>
          <div className="px-4 py-4 space-y-3">
            <div>
              <p className="text-sm text-foreground">Delete account</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Permanently removes your account, saved jobs, and applications. This cannot be
                undone.
              </p>
            </div>

            {!deleteConfirm ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setDeleteConfirm(true)}
                className="text-xs border border-destructive/20 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 size={13} className="mr-1.5" />
                Delete my account
              </Button>
            ) : (
              <div className="space-y-3">
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(event) => setDeletePassword(event.target.value)}
                  placeholder="Enter your password to confirm"
                  className="w-full bg-background border border-destructive/30 rounded-xl px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-destructive"
                />
                {deleteError && <Notice tone="error">{deleteError}</Notice>}
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setDeleteConfirm(false);
                      setDeletePassword('');
                      setDeleteError(null);
                    }}
                    className="text-xs text-muted-foreground hover:text-foreground hover:bg-accent"
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleDeleteAccount}
                    disabled={deleting || !deletePassword}
                    className="text-xs bg-destructive hover:bg-destructive/90 text-destructive-foreground border-0"
                  >
                    {deleting ? 'Deleting...' : 'Yes, delete everything'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
