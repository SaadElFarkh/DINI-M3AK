import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Mail, Send } from 'lucide-react'
import { Button, Input } from '../../components/ui'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'

export default function ForgotPassword() {
  useDocumentTitle('Mot de passe oublié')
  const { toast } = useToast()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [devToken, setDevToken] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await api.post('/auth/forgot-password', { email: email.trim() })
      setSent(true)
      setDevToken(response.data?.dev_token || '')
      toast('Demande enregistrée.')
    } catch (err) {
      setError(err.fields?.email || err.message)
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <div className="auth-panel">
        <div className="auth-success">
          <span className="auth-success-icon"><Mail size={28} /></span>
          <h2>Consultez votre boîte mail</h2>
          <p>
            Si un compte est associé à <strong>{email}</strong>, un lien de réinitialisation valable
            une heure vient d’être préparé. Pensez à vérifier vos courriers indésirables.
          </p>
          {devToken ? (
            <div className="dev-link">
              <strong>Mode développement</strong>
              Aucun e-mail réel n’est envoyé.{' '}
              <Link to={`/reinitialiser-mot-de-passe?token=${devToken}`}>Ouvrir le lien de réinitialisation</Link>.
            </div>
          ) : null}
          <Button to="/connexion" variant="dark" icon={ArrowLeft} style={{ marginTop: 18 }}>Retour à la connexion</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-panel">
      <span className="eyebrow">Récupération du compte</span>
      <h1>Mot de passe oublié</h1>
      <p className="lead">
        Saisissez l’adresse e-mail de votre compte. Vous recevrez un lien sécurisé pour choisir un nouveau mot de passe.
      </p>

      <form className="auth-form" onSubmit={submit}>
        <Input
          label="Adresse e-mail"
          name="email"
          type="email"
          icon={Mail}
          required
          autoComplete="email"
          placeholder="vous@etablissement.ma"
          value={email}
          error={error}
          onChange={(event) => { setEmail(event.target.value); setError('') }}
        />
        <Button type="submit" icon={Send} loading={loading} full>Envoyer le lien</Button>
      </form>

      <p className="auth-switch">
        <Link to="/connexion">Revenir à la connexion</Link>
        {' · '}
        <Link to="/inscription">Créer un compte</Link>
      </p>
    </div>
  )
}
