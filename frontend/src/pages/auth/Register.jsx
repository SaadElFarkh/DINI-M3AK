import { useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import {
  ArrowRight, Building2, CheckCircle2, GraduationCap, LockKeyhole, Mail, Phone, User, UserRound,
} from 'lucide-react'
import { Alert, Button, Checkbox, Input, Select } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { useFetch } from '../../hooks/useFetch'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import api from '../../api/client'

const CATEGORIES = [
  { value: 'ETUDIANT', label: 'Étudiant(e)' },
  { value: 'EMPLOYE', label: 'Employé(e)' },
  { value: 'ADMINISTRATIF', label: 'Personnel administratif' },
  { value: 'AUTRE', label: 'Autre membre' },
]

const INITIAL = {
  prenom: '',
  nom: '',
  email: '',
  telephone: '',
  categorie: 'ETUDIANT',
  identifiant_membre: '',
  institution_id: '',
  password: '',
  password_confirmation: '',
  terms: false,
}

export default function Register() {
  useDocumentTitle('Créer un compte')
  const { user, loading, homePath } = useAuth()
  const { toast } = useToast()
  const { data: institutions, loading: loadingInstitutions } = useFetch('/public/institutions')
  const [form, setForm] = useState(INITIAL)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null)

  const selected = useMemo(
    () => (institutions || []).find((institution) => String(institution.id) === String(form.institution_id)),
    [institutions, form.institution_id],
  )

  if (!loading && user) return <Navigate to={homePath} replace />

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
    setError(null)
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!form.terms) {
      setErrors({ terms: 'Vous devez accepter les conditions générales et la politique de confidentialité.' })
      return
    }
    setSubmitting(true)
    setErrors({})
    setError(null)
    try {
      const response = await api.post('/auth/register', {
        prenom: form.prenom,
        nom: form.nom,
        email: form.email,
        telephone: form.telephone || null,
        categorie: form.categorie,
        identifiant_membre: form.identifiant_membre || null,
        institution_id: Number(form.institution_id),
        password: form.password,
        password_confirmation: form.password_confirmation,
      })
      setResult(response.data)
      toast('Inscription enregistrée. Vérifiez votre adresse e-mail.')
    } catch (err) {
      setErrors(err.fields || {})
      setError(err)
      toast(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (result) {
    const verifyLink = `/verifier-email?email=${encodeURIComponent(result.email)}${result.dev_token ? `&token=${result.dev_token}` : ''}`
    return (
      <div className="auth-panel">
        <div className="auth-success">
          <span className="auth-success-icon"><CheckCircle2 size={30} /></span>
          <h2>Vérifiez votre e-mail</h2>
          <p>
            Un message de confirmation a été préparé pour <strong>{result.email}</strong>.
            {result.email_matches_domain
              ? ' Votre adresse correspond au domaine de votre établissement : votre compte sera activé automatiquement après vérification.'
              : ' Votre adresse ne correspond pas au domaine officiel : un administrateur devra valider votre compte après vérification.'}
          </p>
          <Button to={verifyLink} icon={Mail} iconRight={ArrowRight}>Vérifier maintenant</Button>
          {result.dev_token ? (
            <div className="dev-link">
              <strong>Mode développement</strong>
              Aucun e-mail réel n’est envoyé. Utilisez ce lien de vérification :{' '}
              <Link to={verifyLink}>ouvrir le lien</Link>.
            </div>
          ) : null}
          <p className="auth-switch">Déjà vérifié ? <Link to="/connexion">Se connecter</Link></p>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-panel wide">
      <span className="eyebrow">Rejoindre la communauté</span>
      <h1>Créer un compte</h1>
      <p className="lead">Réservé aux membres d’un établissement partenaire. Votre campus valide votre inscription.</p>

      {error ? (
        <Alert tone="danger" title="Inscription impossible">
          {error.message}
          {error.code === 'REGISTRATION_CLOSED' ? (
            <div style={{ marginTop: 8 }}><Link to="/contact" className="small">Contacter l’équipe</Link></div>
          ) : null}
        </Alert>
      ) : null}

      <form className="auth-form" onSubmit={submit} noValidate>
        <div className="form-row">
          <Input
            label="Prénom"
            name="prenom"
            icon={UserRound}
            required
            autoComplete="given-name"
            placeholder="Yasmine"
            value={form.prenom}
            error={errors.prenom}
            onChange={(event) => update('prenom', event.target.value)}
          />
          <Input
            label="Nom"
            name="nom"
            icon={User}
            required
            autoComplete="family-name"
            placeholder="El Amrani"
            value={form.nom}
            error={errors.nom}
            onChange={(event) => update('nom', event.target.value)}
          />
        </div>

        <Input
          label="Adresse e-mail"
          name="email"
          type="email"
          icon={Mail}
          required
          autoComplete="email"
          placeholder="vous@etablissement.ma"
          value={form.email}
          error={errors.email}
          onChange={(event) => update('email', event.target.value)}
          hint="Utilisez de préférence l’adresse officielle de votre établissement."
        />

        <div className="form-row">
          <Input
            label="Téléphone"
            name="telephone"
            type="tel"
            icon={Phone}
            placeholder="06 12 34 56 78"
            value={form.telephone}
            error={errors.telephone}
            onChange={(event) => update('telephone', event.target.value)}
          />
          <Input
            label="Identifiant membre"
            name="identifiant_membre"
            icon={GraduationCap}
            placeholder="Numéro étudiant (optionnel)"
            value={form.identifiant_membre}
            error={errors.identifiant_membre}
            onChange={(event) => update('identifiant_membre', event.target.value)}
          />
        </div>

        <div className="form-row">
          <Select
            label="Établissement"
            name="institution_id"
            required
            value={form.institution_id}
            error={errors.institution_id}
            onChange={(event) => update('institution_id', event.target.value)}
          >
            <option value="">{loadingInstitutions ? 'Chargement…' : 'Choisir mon établissement'}</option>
            {(institutions || []).map((institution) => (
              <option key={institution.id} value={institution.id}>{institution.nom} — {institution.ville}</option>
            ))}
          </Select>
          <Select
            label="Catégorie"
            name="categorie"
            required
            value={form.categorie}
            error={errors.categorie}
            onChange={(event) => update('categorie', event.target.value)}
          >
            {CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>{category.label}</option>
            ))}
          </Select>
        </div>

        {selected ? (
          <div className="res-banner">
            <Building2 size={14} style={{ marginInlineEnd: 6 }} />
            {selected.email_domaine
              ? <>Domaine officiel : <strong>{selected.email_domaine}</strong>. Les adresses hors domaine seront validées par un administrateur.</>
              : <>Aucun domaine imposé : votre inscription sera validée par l’administration de {selected.nom}.</>}
          </div>
        ) : null}

        <div className="form-row">
          <Input
            label="Mot de passe"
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
            icon={LockKeyhole}
            required
            autoComplete="new-password"
            placeholder="Répétez le mot de passe"
            value={form.password_confirmation}
            error={errors.password_confirmation}
            onChange={(event) => update('password_confirmation', event.target.value)}
          />
        </div>

        <div>
          <Checkbox
            label={<>J’accepte les <Link to="/conditions" target="_blank">conditions générales</Link> et la <Link to="/confidentialite" target="_blank">politique de confidentialité</Link>.</>}
            checked={form.terms}
            onChange={(event) => update('terms', event.target.checked)}
          />
          {errors.terms ? <p className="field-error">{errors.terms}</p> : null}
        </div>

        <Button type="submit" icon={User} loading={submitting} full>
          Créer mon compte
        </Button>
      </form>

      <p className="auth-switch">
        Déjà membre ? <Link to="/connexion">Se connecter</Link>
      </p>
    </div>
  )
}
