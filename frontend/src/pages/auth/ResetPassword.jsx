import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, KeyRound, LockKeyhole, ShieldAlert } from 'lucide-react'
import { Alert, Button, Input } from '../../components/ui'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'

export default function ResetPassword() {
  useDocumentTitle('Réinitialiser le mot de passe')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const token = params.get('token') || ''
  const [form, setForm] = useState({ password: '', password_confirmation: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
    setError(null)
  }

  const submit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setErrors({})
    setError(null)
    try {
      await api.post('/auth/reset-password', { token, ...form })
      setDone(true)
      toast('Mot de passe réinitialisé.')
    } catch (err) {
      setErrors(err.fields || {})
      setError(err)
    } finally {
      setLoading(false)
    }
  }

  if (!token) {
    return (
      <div className="auth-panel">
        <Alert tone="warning" title="Lien incomplet" icon={ShieldAlert}>
          Ce lien de réinitialisation est invalide. Demandez un nouveau lien depuis la page
          « Mot de passe oublié ».
        </Alert>
        <Button to="/mot-de-passe-oublie" variant="dark" full iconRight={ArrowRight} style={{ marginTop: 16 }}>
          Demander un nouveau lien
        </Button>
      </div>
    )
  }

  if (done) {
    return (
      <div className="auth-panel">
        <div className="auth-success">
          <span className="auth-success-icon"><CheckCircle2 size={30} /></span>
          <h2>Mot de passe modifié</h2>
          <p>Votre nouveau mot de passe est enregistré. Toutes les sessions précédentes ont été déconnectées.</p>
          <Button to="/connexion" variant="dark" iconRight={ArrowRight}>Se connecter</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-panel">
      <span className="eyebrow">Sécurisation du compte</span>
      <h1>Nouveau mot de passe</h1>
      <p className="lead">Choisissez un mot de passe robuste, différent de vos anciens mots de passe.</p>

      {error ? (
        <Alert tone="danger" title="Réinitialisation impossible">
          {error.message}
          {error.code === 'INVALID_TOKEN' ? (
            <div style={{ marginTop: 8 }}><Link to="/mot-de-passe-oublie" className="small">Demander un nouveau lien</Link></div>
          ) : null}
        </Alert>
      ) : null}

      <form className="auth-form" onSubmit={submit}>
        <Input
          label="Nouveau mot de passe"
          name="password"
          type="password"
          icon={LockKeyhole}
          required
          autoComplete="new-password"
          placeholder="8 caractères minimum"
          value={form.password}
          error={errors.password}
          onChange={(event) => update('password', event.target.value)}
        />
        <Input
          label="Confirmer le mot de passe"
          name="password_confirmation"
          type="password"
          icon={KeyRound}
          required
          autoComplete="new-password"
          placeholder="Répétez le mot de passe"
          value={form.password_confirmation}
          error={errors.password_confirmation}
          onChange={(event) => update('password_confirmation', event.target.value)}
        />
        <Button type="submit" icon={KeyRound} loading={loading} full>Enregistrer le mot de passe</Button>
      </form>

      <p className="auth-switch">
        <Link to="/connexion">Revenir à la connexion</Link>
      </p>
      <button
        type="button"
        className="auth-switch"
        style={{ border: 0, background: 'transparent', width: '100%', cursor: 'pointer' }}
        onClick={() => navigate('/mot-de-passe-oublie')}
      >
        Demander un autre lien
      </button>
    </div>
  )
}
