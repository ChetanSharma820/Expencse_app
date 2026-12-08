import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

export default function Login({ initialMode = 'login', initialNotice = '', onClearNotice, onPasswordUpdated }) {
  const navigate = useNavigate()
  const [mode, setMode] = useState(initialMode) // 'login' | 'signup' | 'forgot' | 'verify_otp' | 'new_password'
  const [displayName, setDisplayName] = useState('')
  const [mobileNo, setMobileNo] = useState('')
  const [email, setEmail] = useState('')
  const [otpChannel, setOtpChannel] = useState('email') // 'email' | 'mobile'
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState(initialNotice)
  const [needsConfirm, setNeedsConfirm] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setMode(initialMode)
  }, [initialMode])

  useEffect(() => {
    if (initialNotice) setInfo(initialNotice)
  }, [initialNotice])

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setError('')
    setInfo('')
    setNeedsConfirm(false)
    if (onClearNotice) onClearNotice()
  }

  async function handleLogin(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setInfo('')
    setNeedsConfirm(false)

    const identifier = email.trim()

    // 1. Check email or mobile_no + password against public.profiles table
    const { data: matchedEmail, error: rpcError } = await supabase.rpc('verify_profile_login', {
      p_identifier: identifier,
      p_password: password,
    })

    const loginEmail = matchedEmail || (identifier.includes('@') ? identifier : null)

    if (!loginEmail) {
      setBusy(false)
      return setError(rpcError ? rpcError.message : 'Invalid login credentials')
    }

    // 2. Establish Supabase Auth session so RLS (auth.uid()) works for expenses & budgets
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: loginEmail,
      password,
    })
    if (authError) {
      if (authError.message.toLowerCase().includes('email not confirmed')) {
        setNeedsConfirm(true)
        setError('Email not confirmed yet. Check your inbox or resend confirmation below.')
      } else {
        setError(authError.message)
      }
      setBusy(false)
      return
    }

    setBusy(false)
    if (onClearNotice) onClearNotice()
    if (onClearNotice) onClearNotice()
    navigate('/', { replace: true })
  }

  async function handleResendConfirm() {
    setBusy(true)
    setError('')
    const { error: resendError } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
    })
    setBusy(false)
    if (resendError) return setError(resendError.message)
    setInfo('Confirmation email resent! Please check your inbox/spam folder.')
    setNeedsConfirm(false)
  }

  async function handleSignUp(e) {
    e.preventDefault()
    setError('')
    setInfo('')

    if (password.length < 6) {
      return setError('Password must be at least 6 characters.')
    }
    if (password !== confirmPassword) {
      return setError('Passwords do not match.')
    }

    setBusy(true)
    const cleanEmail = email.trim().toLowerCase()
    const cleanName = displayName.trim() || cleanEmail.split('@')[0]
    const cleanMobile = mobileNo.trim() || null

    const { error: rpcError } = await supabase.rpc('create_user_account', {
      p_email: cleanEmail,
      p_password: password,
      p_display_name: cleanName,
      p_mobile_no: cleanMobile,
    })

    if (rpcError) {
      setBusy(false)
      return setError(rpcError.message)
    }

    const { error: loginError } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    })
    setBusy(false)

    if (loginError) {
      setInfo('Account created! Please login with your email and password.')
      setPassword('')
      setConfirmPassword('')
      setMode('login')
      return
    }

    if (onClearNotice) onClearNotice()
    navigate('/', { replace: true })
  }

  async function handleSendOtp(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setInfo('')

    const identifier = (otpChannel === 'mobile' ? mobileNo : email).trim()
    const { data, error: otpErr } = await supabase.rpc('generate_user_otp', {
      p_identifier: identifier,
      p_channel: otpChannel,
    })
    setBusy(false)

    if (otpErr || !data || data.length === 0) {
      return setError(otpErr ? otpErr.message : 'No account found for this email/mobile.')
    }

    setInfo(
      `OTP generated for your ${otpChannel} (${identifier}). Enter the 6-digit OTP from otp_codes / your ${otpChannel} below.`
    )
    setMode('verify_otp')
  }

  async function handleVerifyOtp(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setInfo('')

    const identifier = (otpChannel === 'mobile' ? mobileNo : email).trim()
    const { data: matched, error: otpError } = await supabase.rpc('verify_user_otp', {
      p_identifier: identifier,
      p_channel: otpChannel,
      p_otp: otp.trim(),
    })
    setBusy(false)

    if (otpError) return setError(otpError.message)
    if (!matched) return setError('Invalid or expired OTP. Please check and try again.')

    setInfo('OTP verified! Please enter your new password.')
    setMode('new_password')
  }

  async function handleUpdatePassword(e) {
    e.preventDefault()
    setError('')
    setInfo('')

    if (password.length < 6) {
      return setError('New password must be at least 6 characters.')
    }
    if (password !== confirmPassword) {
      return setError('Passwords do not match.')
    }

    setBusy(true)
    const identifier = (otpChannel === 'mobile' ? mobileNo : email).trim()

    if (otp.trim()) {
      const { data: updated, error: resetErr } = await supabase.rpc('reset_profile_password', {
        p_identifier: identifier,
        p_channel: otpChannel,
        p_otp: otp.trim(),
        p_new_password: password,
      })
      setBusy(false)
      if (resetErr) return setError(resetErr.message)
      if (!updated) return setError('OTP expired or invalid. Please request a new OTP.')

      setPassword('')
      setConfirmPassword('')
      setOtp('')
      setInfo('Password updated successfully! Please login with your new password.')
      setMode('login')
      return
    }

    const { data: updateData, error: updateError } = await supabase.auth.updateUser({ password })
    if (!updateError && updateData?.user) {
      await supabase
        .from('profiles')
        .update({ password, password_updated_at: new Date().toISOString() })
        .eq('id', updateData.user.id)
    }
    setBusy(false)

    if (updateError) return setError(updateError.message)

    setPassword('')
    setConfirmPassword('')
    setOtp('')
    if (onPasswordUpdated) onPasswordUpdated()
  }

  return (
    <div className="login card">
      <img src="/logo.png" alt="My Expense Manager" className="login-logo-img" />

      {(mode === 'login' || mode === 'signup') && (
        <div className="auth-tabs">
          <button
            type="button"
            className={mode === 'login' ? 'tab-btn active' : 'tab-btn'}
            onClick={() => switchMode('login')}
          >
            Login
          </button>
          <button
            type="button"
            className={mode === 'signup' ? 'tab-btn active' : 'tab-btn'}
            onClick={() => switchMode('signup')}
          >
            Sign Up
          </button>
        </div>
      )}

      {mode === 'login' && (
        <form className="form" onSubmit={handleLogin}>
          <input
            type="text"
            placeholder="Email or Mobile Number"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            required
          />
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
          <div className="auth-row">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
              />
              Show password
            </label>
            <button
              type="button"
              className="link-btn"
              onClick={() => switchMode('forgot')}
            >
              Forgot password?
            </button>
          </div>
          <button type="submit" disabled={busy}>
            {busy ? 'Logging in...' : 'Login'}
          </button>
        </form>
      )}

      {mode === 'signup' && (
        <form className="form" onSubmit={handleSignUp}>
          <input
            type="text"
            placeholder="Your Name (for profile)"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
          />
          <input
            type="tel"
            placeholder="Mobile Number (e.g. +919876543210)"
            value={mobileNo}
            onChange={(e) => setMobileNo(e.target.value)}
          />
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Password (min 6 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Confirm Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={(e) => setShowPassword(e.target.checked)}
            />
            Show password
          </label>
          <button type="submit" disabled={busy}>
            {busy ? 'Creating account...' : 'Create Account'}
          </button>
        </form>
      )}

      {mode === 'forgot' && (
        <form className="form" onSubmit={handleSendOtp}>
          <p className="muted">Choose where to receive your password reset OTP:</p>
          <div className="auth-tabs">
            <button
              type="button"
              className={otpChannel === 'email' ? 'tab-btn active' : 'tab-btn'}
              onClick={() => setOtpChannel('email')}
            >
              Email OTP
            </button>
            <button
              type="button"
              className={otpChannel === 'mobile' ? 'tab-btn active' : 'tab-btn'}
              onClick={() => setOtpChannel('mobile')}
            >
              Mobile OTP
            </button>
          </div>
          {otpChannel === 'email' ? (
            <input
              type="email"
              placeholder="Registered Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          ) : (
            <input
              type="tel"
              placeholder="Registered Mobile (+919876543210)"
              value={mobileNo}
              onChange={(e) => setMobileNo(e.target.value)}
              required
            />
          )}
          <button type="submit" disabled={busy}>
            {busy ? 'Sending OTP...' : 'Send OTP'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => switchMode('login')}
          >
            Back to Login
          </button>
        </form>
      )}

      {mode === 'verify_otp' && (
        <form className="form" onSubmit={handleVerifyOtp}>
          <p className="muted">
            Enter the 6-digit OTP sent to <b>{otpChannel === 'mobile' ? mobileNo : email}</b>.
          </p>
          <input
            type="text"
            inputMode="numeric"
            placeholder="Enter 6-digit OTP"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            required
          />
          <button type="submit" disabled={busy}>
            {busy ? 'Verifying...' : 'Verify OTP'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => switchMode('forgot')}
          >
            Resend OTP
          </button>
        </form>
      )}

      {mode === 'new_password' && (
        <form className="form" onSubmit={handleUpdatePassword}>
          <p className="muted">Set your new password below.</p>
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="New Password (min 6 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Confirm New Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={(e) => setShowPassword(e.target.checked)}
            />
            Show password
          </label>
          <button type="submit" disabled={busy}>
            {busy ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      )}

      {info && <p className="success-msg">{info}</p>}
      {error && <p className="error">{error}</p>}
    </div>
  )
}
