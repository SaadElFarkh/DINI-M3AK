import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AlertCircle, ArrowRight, CheckCircle2, Mail, RefreshCw, ShieldCheck } from 'lucide-react'
import { Alert, Button, Input, PageLoader } from '../../components/ui'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'

export default function VerifyEmail() {
  useDocumentTitle('Vérification de l’e-mail')
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const initialEmail = params.get('email') || ''
  const { toast } = useToast()
  const [state, setState] = useState({ status: token ? 'verifying' : 'idle', message: '', accountStatus: null })
  const [email, setEmail] = useState(initialEmail)
  const [resending, setResending] = useState(false)
  const [devToken, setDevToken] = useState('')
  const processedToken = useRef('')

  useEffect(() => {
    if (!token || processedToken.current === token) return
    processedToken.current = token
    setState({ status: 'verifying', message: '', accountStatus: null })
    let active = true
    api.post('/auth/verify-email', { token })
      .then((response) => {
        if (!active) return
        setState({
          status: 'success',
          message: response.data?.message || 'Votre adresse e-mail est vérifiée.',
          accountStatus: response.data?.account_status || null,
        })
      })
      .catch((error) => {
        if (!active) return
        setState({ status: 'error', message: error.message, code: error.code })
      })
    return () => { active = false }
  }, [token])

  const resend = async (event) => {
    event.preventDefault()
    if (!email.trim()) return
    setResending(true)
    try {
      const response = await api.post('/auth/resend-verification', { email: email.trim() })
      setDevToken(response.data?.dev_token || '')
      toast('Un nouveau lien de vérification a été préparé.')
    } catch (error) {
      toast(error.message, 'error')
    } finally {
      setResending(false)
    }
  }

  if (state.status === 'verifying') {
    return (
      <div className="auth-panel">
        <PageLoader label="Vérification de votre adresse e-mail…" />
      </div>
    )
  }

  if (state.status === 'success') {
    const active = state.accountStatus === 'ACTIVE'
    return (
      <div className="auth-panel">
        <div className="auth-success">
          <span className="auth-success-icon"><CheckCircle2 size={30} /></span>
          <h2>Adresse e-mail vérifiée</h2>
          <p>
            {active
              ? 'Votre compte est actif. Vous pouvez désormais vous connecter et réserver votre premier trajet.'
              : 'Votre adresse est confirmée. Votre compte attend maintenant la validation de votre établissement : vous recevrez une notification dès son activation.'}
          </p>
          <Button to={active ? '/connexion' : '/'} iconRight={ArrowRight} variant="dark">
            {active ? 'Se connecter' : 'Retour à l’accueil'}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-panel">
      <span className="eyebrow">Dernière étape</span>
      <h1>Vérifiez votre e-mail</h1>
      <p className="lead">
        Ouvrez le lien reçu par e-mail pour confirmer votre adresse. Le lien est valable 24 heures.
      </p>

      {state.status === 'error' ? (
        <Alert tone="danger" title="Lien invalide ou expiré" icon={AlertCircle}>
          {state.message} Vous pouvez demander un nouveau lien ci-dessous.
        </Alert>
      ) : null}

      <form className="auth-form" onSubmit={resend}>
        <Input
          label="Adresse e-mail"
          name="email"
          type="email"
          icon={Mail}
          required
          placeholder="vous@etablissement.ma"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          hint="Saisissez l’adresse utilisée lors de votre inscription."
        />
        <Button type="submit" variant="dark" icon={RefreshCw} loading={resending} full>
          Renvoyer le lien de vérification
        </Button>
      </form>

      {devToken ? (
        <div className="dev-link">
          <strong>Mode développement</strong>
          Aucun e-mail réel n’est envoyé. <Link to={`/verifier-email?email=${encodeURIComponent(email)}&token=${devToken}`}>Ouvrir le lien de vérification</Link>.
        </div>
      ) : null}

      <div className="row" style={{ marginTop: 22, gap: 8 }}>
        <ShieldCheck size={15} className="muted" />
        <span className="tiny muted">Le lien est personnel. Ne le partagez jamais.</span>
      </div>
      <p className="auth-switch">
        Déjà vérifié ? <Link to="/connexion">Se connecter</Link>
      </p>
    </div>
  )
}
