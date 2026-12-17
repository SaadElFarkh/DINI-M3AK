import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, KeyRound, LockKeyhole, Mail, ShieldAlert, ShieldCheck } from 'lucide-react'
import { Alert, Button, Input } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

const DEMO = [
  { label: 'Administrateur', email: 'superadmin@dinim3ak.ma', password: 'Admin@12345' },
  { label: 'Administrateur — UH2C', email: 'admin@uh2c.ma', password: 'Admin@12345' },
  { label: 'Administrateur — EMSI', email: 'admin@emsi.ma', password: 'Admin@12345' },
  { label: 'Conducteur', email: 'conducteur@uh2c.ma', password: 'Conducteur@12345' },
  { label: 'Passager', email: 'passager@uh2c.ma', password: 'Passager@12345' },
  { label: 'Membre standard', email: 'hamza@uh2c.ma', password: 'Passager@12345' },
]

export default function Login() {
  useDocumentTitle('Connexion')
  const { user, loading, login, homePath } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { toast } = useToast()

  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  if (!loading && user) return <Navigate to={homePath} replace />

  // Accept an internal redirect from router state or a `?next=` query param.
  // Reject absolute URLs (`//host`) to avoid open redirects.
  const safeNext = (value) => {
    if (typeof value !== 'string') return null
    if (!value.startsWith('/') || value.startsWith('//')) return null
    return value
  }
  const from = safeNext(location.state?.from)
    || safeNext(new URLSearchParams(location.search).get('next'))

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
    setError(null)
  }

  const submit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setErrors({})
    setError(null)
    try {
      const profile = await login(form.email.trim(), form.password)
      toast(`Bienvenue, ${profile.prenom} !`)
      const target = from || (profile.roles?.includes('ADMIN')
        ? '/admin'
        : profile.roles?.includes('ADMIN')
          ? '/admin'
          : profile.is_driver_verified
            ? '/conducteur'
            : '/membre')
      navigate(target, { replace: true })
    } catch (err) {
      setErrors(err.fields || {})
      setError(err)
      if (err.code !== 'EMAIL_NOT_VERIFIED') toast(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const fillDemo = (account) => {
    setForm({ email: account.email, password: account.password })
    setErrors({})
    setError(null)
  }

  return (
    <div className="auth-panel">
      <span className="eyebrow">Bon retour parmi nous</span>
      <h1>Connexion</h1>
      <p className="lead">Accédez à votre espace passager, conducteur ou administrateur.</p>

      {error?.code === 'EMAIL_NOT_VERIFIED' ? (
        <Alert tone="warning" title="Adresse e-mail non vérifiée" icon={ShieldAlert}>
          <p style={{ marginBottom: 8 }}>Vérifiez votre adresse e-mail avant de vous connecter.</p>
          <Link
            to={`/verifier-email?email=${encodeURIComponent(form.email)}${error.fields?.dev_token ? `&token=${error.fields.dev_token}` : ''}`}
            className="btn btn-sm btn-dark"
          >
            Vérifier mon e-mail <ArrowRight size={14} />
          </Link>
        </Alert>
      ) : null}

      {error && error.code !== 'EMAIL_NOT_VERIFIED' ? (
        <Alert tone={error.code === 'TOO_MANY_ATTEMPTS' ? 'danger' : 'danger'} title="Connexion impossible" icon={ShieldAlert}>
          {error.message}
          {['ACCOUNT_PENDING', 'ACCOUNT_SUSPENDED', 'ACCOUNT_REJECTED'].includes(error.code) ? (
            <div style={{ marginTop: 8 }}>
              <Link to="/contact" className="small">Contacter l’équipe DINI M3AK</Link>
            </div>
          ) : null}
        </Alert>
      ) : null}

      <form className="auth-form" onSubmit={submit} noValidate>
        <Input
          label="Adresse e-mail"
          name="email"
          type="email"
          icon={Mail}
          autoComplete="email"
          required
          placeholder="vous@campus.ma"
          value={form.email}
          error={errors.email}
          onChange={(event) => update('email', event.target.value)}
        />
        <div>
          <Input
            label="Mot de passe"
            name="password"
            type="password"
            icon={LockKeyhole}
            autoComplete="current-password"
            required
            placeholder="Votre mot de passe"
            value={form.password}
            error={errors.password}
            onChange={(event) => update('password', event.target.value)}
          />
          <div className="row-between" style={{ marginTop: 8 }}>
            <span className="tiny muted">8 caractères minimum</span>
            <Link to="/mot-de-passe-oublie" className="tiny" style={{ fontWeight: 600 }}>Mot de passe oublié ?</Link>
          </div>
        </div>
        <Button type="submit" icon={ArrowRight} iconRight={ArrowRight} loading={submitting} full>
          Se connecter
        </Button>
      </form>

      <p className="auth-switch">
        Pas encore de compte ? <Link to="/inscription">Créer un compte</Link>
      </p>

      {import.meta.env.DEV ? (
        <details className="auth-demo">
          <summary>Comptes de démonstration</summary>
          <div className="auth-demo-grid">
            {DEMO.map((account) => (
              <button key={account.email} type="button" onClick={() => fillDemo(account)}>
                <strong style={{ display: 'block', color: 'var(--ink)' }}>{account.label}</strong>
                <span>{account.email}</span>
              </button>
            ))}
          </div>
        </details>
      ) : null}

      <div className="row" style={{ marginTop: 24, justifyContent: 'center', gap: 8 }}>
        <ShieldCheck size={15} className="muted" />
        <span className="tiny muted">Connexion sécurisée · Vos données restent privées</span>
      </div>
      <div className="row" style={{ justifyContent: 'center', marginTop: 8 }}>
        <KeyRound size={14} className="muted" />
        <Link to="/inscription" className="tiny muted">Vous avez perdu l’accès à votre e-mail ?</Link>
      </div>
    </div>
  )
}
