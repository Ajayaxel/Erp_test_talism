import { useEffect, useRef, useState } from 'react';
import { Briefcase, Building2, Camera, Mail, Phone, Save } from 'lucide-react';
import { Avatar, Badge, Button, Card, Input, Select } from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { authService } from '../../../services/authService';
import { ROLE_LABELS } from '../../../utils/formatters';

export function MyProfilePage() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const avatarInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState('details');
  const [profileForm, setProfileForm] = useState({
    name: '',
    phone: '',
    department: '',
    designation: '',
    preferences: {
      emailNotifications: true,
      compactMode: false,
      defaultNavLayout: 'topnav',
    },
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    if (!user) return;
    setProfileForm({
      name: user.name || '',
      phone: user.phone || '',
      department: user.department || '',
      designation: user.designation || '',
      preferences: {
        emailNotifications: user.preferences?.emailNotifications ?? true,
        compactMode: user.preferences?.compactMode ?? false,
        defaultNavLayout: user.preferences?.defaultNavLayout || 'topnav',
      },
    });
  }, [user]);

  const handleAvatarSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingAvatar(true);
    try {
      const res = await authService.uploadAvatar(file);
      setUser(res.data);
      toast.success(res.message || 'Profile picture updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authService.updateProfile(profileForm);
      setUser(res.data);
      if (profileForm.preferences?.defaultNavLayout) {
        localStorage.setItem('erp_nav_layout', profileForm.preferences.defaultNavLayout);
      }
      toast.success(res.message || 'Profile updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('New password and confirmation do not match');
      return;
    }

    setChangingPassword(true);
    try {
      const res = await authService.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setUser(res.data?.user || res.data);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success(res.message || 'Password updated successfully');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
          My profile
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Manage your employee details, profile picture, password, and account preferences.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Profile Card */}
        <Card className="h-fit">
          <div className="flex flex-col items-center text-center">
            <div className="relative">
              <Avatar user={user} size="3xl" tone="brand" className="border-2 border-brand/30" />

              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarSelected}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
                className="absolute right-0 bottom-0 flex h-8 w-8 items-center justify-center rounded-full border border-subtle bg-surface text-brand shadow-md transition hover:bg-brand-soft"
                title="Change profile picture"
              >
                <Camera className="h-4 w-4" />
              </button>
            </div>

            <h2 className="mt-4 text-lg font-semibold text-ink-primary">{user?.name}</h2>
            <p className="text-xs text-ink-muted">
              {user?.designation || ROLE_LABELS[user?.role] || user?.role}
            </p>
            <div className="mt-2">
              <Badge value={user?.role} label={ROLE_LABELS[user?.role] || user?.role} />
            </div>
          </div>

          <div className="mt-6 space-y-3 border-t border-subtle pt-5 text-xs">
            <div className="flex items-center gap-3 text-ink-secondary">
              <Mail className="h-4 w-4 shrink-0 text-brand" />
              <span className="truncate">{user?.email}</span>
            </div>
            <div className="flex items-center gap-3 text-ink-secondary">
              <Phone className="h-4 w-4 shrink-0 text-brand" />
              <span>{user?.phone || 'No phone number added'}</span>
            </div>
            <div className="flex items-center gap-3 text-ink-secondary">
              <Building2 className="h-4 w-4 shrink-0 text-brand" />
              <span>{user?.department || 'Operations'}</span>
            </div>
            <div className="flex items-center gap-3 text-ink-secondary">
              <Briefcase className="h-4 w-4 shrink-0 text-brand" />
              <span>{user?.designation || 'Not specified'}</span>
            </div>
          </div>
        </Card>

        {/* Right Tabs & Forms */}
        <div className="space-y-4 lg:col-span-2">
          <div className="inline-flex rounded-xl border border-subtle bg-surface p-1">
            {[
              { id: 'details', label: 'Employee Details' },
              { id: 'password', label: 'Change Password' },
              { id: 'settings', label: 'Account Settings' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                  activeTab === tab.id
                    ? 'bg-brand text-surface'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'details' ? (
            <Card title="Employee details">
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Full name"
                    required
                    value={profileForm.name}
                    onChange={(e) =>
                      setProfileForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                  />
                  <Input label="Email address" value={user?.email || ''} disabled />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Phone number"
                    placeholder="+91 98765 43210"
                    value={profileForm.phone}
                    onChange={(e) =>
                      setProfileForm((prev) => ({ ...prev, phone: e.target.value }))
                    }
                  />
                  <Input
                    label="Department"
                    value={profileForm.department}
                    onChange={(e) =>
                      setProfileForm((prev) => ({ ...prev, department: e.target.value }))
                    }
                  />
                </div>

                <Input
                  label="Designation"
                  placeholder="e.g. Senior Software Engineer"
                  value={profileForm.designation}
                  onChange={(e) =>
                    setProfileForm((prev) => ({ ...prev, designation: e.target.value }))
                  }
                />

                <div className="flex justify-end pt-2">
                  <Button type="submit" disabled={savingProfile}>
                    <Save className="h-4 w-4" />
                    {savingProfile ? 'Saving...' : 'Save profile'}
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          {activeTab === 'password' ? (
            <Card title="Change password">
              <form onSubmit={handleChangePassword} className="space-y-4">
                <Input
                  label="Current password"
                  type="password"
                  required
                  value={passwordForm.currentPassword}
                  onChange={(e) =>
                    setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))
                  }
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="New password"
                    type="password"
                    required
                    minLength={8}
                    placeholder="Minimum 8 characters"
                    value={passwordForm.newPassword}
                    onChange={(e) =>
                      setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))
                    }
                  />
                  <Input
                    label="Confirm new password"
                    type="password"
                    required
                    minLength={8}
                    value={passwordForm.confirmPassword}
                    onChange={(e) =>
                      setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))
                    }
                  />
                </div>
                <div className="flex justify-end pt-2">
                  <Button type="submit" disabled={changingPassword}>
                    {changingPassword ? 'Updating...' : 'Update password'}
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          {activeTab === 'settings' ? (
            <Card title="Account settings">
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <Select
                  label="Default navigation layout"
                  value={profileForm.preferences.defaultNavLayout}
                  onChange={(e) =>
                    setProfileForm((prev) => ({
                      ...prev,
                      preferences: {
                        ...prev.preferences,
                        defaultNavLayout: e.target.value,
                      },
                    }))
                  }
                >
                  <option value="topnav">Top Navigation Bar</option>
                  <option value="sidebar">Collapsible Sidebar</option>
                </Select>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-subtle bg-surface-muted/40 p-3.5">
                  <div>
                    <p className="text-xs font-semibold text-ink-primary">
                      Email & alert notifications
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      Receive alerts for task deadlines, announcements, and messages
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={profileForm.preferences.emailNotifications}
                    onChange={(e) =>
                      setProfileForm((prev) => ({
                        ...prev,
                        preferences: {
                          ...prev.preferences,
                          emailNotifications: e.target.checked,
                        },
                      }))
                    }
                    className="h-4 w-4 accent-brand"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-subtle bg-surface-muted/40 p-3.5">
                  <div>
                    <p className="text-xs font-semibold text-ink-primary">Compact display</p>
                    <p className="text-[11px] text-ink-muted">
                      Prefer tighter spacing across task lists and tables
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={profileForm.preferences.compactMode}
                    onChange={(e) =>
                      setProfileForm((prev) => ({
                        ...prev,
                        preferences: {
                          ...prev.preferences,
                          compactMode: e.target.checked,
                        },
                      }))
                    }
                    className="h-4 w-4 accent-brand"
                  />
                </label>

                <div className="flex justify-end pt-2">
                  <Button type="submit" disabled={savingProfile}>
                    <Save className="h-4 w-4" />
                    {savingProfile ? 'Saving...' : 'Save account settings'}
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
