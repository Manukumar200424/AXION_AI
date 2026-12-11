import { useState, FormEvent } from 'react'
import {
  X,
  User as UserIcon,
  Mail,
  Calendar,
  Lock,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
} from 'lucide-react'
import { User } from '../types'
import { updateProfile, changePassword, deleteAccount } from '../api'

interface SettingsModalProps {
  user: User
  onClose: () => void
  onUserUpdated: (user: User) => void
  onAccountDeleted: () => void
}

export default function SettingsModal({
  user,
  onClose,
  onUserUpdated,
  onAccountDeleted,
}: SettingsModalProps) {
  // Profile update state
  const [name, setName] = useState(user.name)
  const [updatingProfile, setUpdatingProfile] = useState(false)
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  const [pwdMsg, setPwdMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Delete account state
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function handleUpdateProfile(e: FormEvent) {
    e.preventDefault()
    setProfileMsg(null)
    if (!name.trim()) {
      setProfileMsg({ type: 'error', text: 'Name cannot be empty.' })
      return
    }
    setUpdatingProfile(true)
    try {
      const res = await updateProfile(name.trim())
      onUserUpdated(res.user)
      setProfileMsg({ type: 'success', text: 'Profile updated successfully.' })
    } catch (err: any) {
      setProfileMsg({ type: 'error', text: err.message || 'Failed to update profile.' })
    } finally {
      setUpdatingProfile(false)
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault()
    setPwdMsg(null)
    if (!currentPassword) {
      setPwdMsg({ type: 'error', text: 'Please enter your current password.' })
      return
    }
    if (newPassword.length < 6) {
      setPwdMsg({ type: 'error', text: 'New password must be at least 6 characters.' })
      return
    }
    if (newPassword !== confirmNewPassword) {
      setPwdMsg({ type: 'error', text: 'New passwords do not match.' })
      return
    }

    setChangingPassword(true)
    try {
      await changePassword(currentPassword, newPassword, confirmNewPassword)
      setPwdMsg({ type: 'success', text: 'Password changed successfully.' })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
    } catch (err: any) {
      setPwdMsg({ type: 'error', text: err.message || 'Failed to change password.' })
    } finally {
      setChangingPassword(false)
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true)
    try {
      await deleteAccount()
      onAccountDeleted()
    } catch (err: any) {
      alert(`Account deletion failed: ${err.message}`)
      setDeleting(false)
    }
  }

  function formatDate(dateStr?: string) {
    if (!dateStr) return 'Unknown'
    try {
      return new Date(dateStr).toLocaleDateString([], {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    } catch {
      return 'Unknown'
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-wrap">
            <UserIcon size={20} className="modal-icon" />
            <h3>Account & Settings</h3>
          </div>
          <button className="modal-close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Account Overview */}
          <div className="settings-section">
            <span className="section-label">ACCOUNT DETAILS</span>
            <div className="account-meta-box">
              <div className="meta-item">
                <Mail size={16} />
                <div>
                  <small>Email Address</small>
                  <b>{user.email}</b>
                </div>
              </div>
              <div className="meta-item">
                <Calendar size={16} />
                <div>
                  <small>Member Since</small>
                  <b>{formatDate(user.created_at)}</b>
                </div>
              </div>
            </div>
          </div>

          {/* Profile Name Form */}
          <div className="settings-section">
            <span className="section-label">PERSONAL PROFILE</span>
            <form onSubmit={handleUpdateProfile} className="settings-form">
              <div className="form-group">
                <label>Full Name</label>
                <div className="input-with-icon">
                  <UserIcon size={16} className="field-icon" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              </div>
              {profileMsg && (
                <div className={`settings-alert ${profileMsg.type}`}>
                  {profileMsg.type === 'success' ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                  <span>{profileMsg.text}</span>
                </div>
              )}
              <button
                type="submit"
                className="secondary-action-btn small"
                disabled={updatingProfile || name.trim() === user.name}
              >
                {updatingProfile ? 'Saving…' : 'Save Name'}
              </button>
            </form>
          </div>

          {/* Change Password Form */}
          <div className="settings-section">
            <span className="section-label">SECURITY & PASSWORD</span>
            <form onSubmit={handleChangePassword} className="settings-form">
              <div className="form-group">
                <label>Current Password</label>
                <div className="input-with-icon">
                  <Lock size={16} className="field-icon" />
                  <input
                    type="password"
                    placeholder="Enter current password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>New Password</label>
                  <div className="input-with-icon">
                    <Lock size={16} className="field-icon" />
                    <input
                      type="password"
                      placeholder="Min 6 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>Confirm New Password</label>
                  <div className="input-with-icon">
                    <Lock size={16} className="field-icon" />
                    <input
                      type="password"
                      placeholder="Repeat new password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {pwdMsg && (
                <div className={`settings-alert ${pwdMsg.type}`}>
                  {pwdMsg.type === 'success' ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                  <span>{pwdMsg.text}</span>
                </div>
              )}

              <button
                type="submit"
                className="secondary-action-btn small"
                disabled={changingPassword || !currentPassword || !newPassword}
              >
                {changingPassword ? 'Updating…' : 'Update Password'}
              </button>
            </form>
          </div>

          {/* Danger Zone */}
          <div className="settings-section danger-zone">
            <span className="section-label danger">DANGER ZONE</span>
            <div className="danger-card">
              <div className="danger-info">
                <ShieldAlert size={20} className="danger-icon" />
                <div>
                  <b>Delete User Account</b>
                  <p>Permanently remove your account, private conversations, documents, and memories.</p>
                </div>
              </div>
              {!deleteConfirmOpen ? (
                <button
                  type="button"
                  className="danger-btn"
                  onClick={() => setDeleteConfirmOpen(true)}
                >
                  <Trash2 size={14} />
                  <span>Delete Account</span>
                </button>
              ) : (
                <div className="delete-confirm-box">
                  <p>Are you absolutely certain? This action cannot be undone.</p>
                  <div className="confirm-btns-row">
                    <button
                      type="button"
                      className="secondary-action-btn small"
                      onClick={() => setDeleteConfirmOpen(false)}
                      disabled={deleting}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="danger-btn"
                      onClick={handleDeleteAccount}
                      disabled={deleting}
                    >
                      {deleting ? 'Deleting…' : 'Yes, Delete Permanently'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
