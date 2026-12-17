import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeftRight, CalendarDays, Filter, MapPin, Search, SlidersHorizontal, Users } from 'lucide-react'
import { Button, Checkbox, Input, Select, Skeleton, EmptyState, Pagination } from './ui'
import TripCard from './TripCard'
import { useFetch } from '../hooks/useFetch'
import { useI18n } from '../context/I18nContext'
import { todayISO } from '../utils/format'

function fromParams(searchParams, fallbackInstitution = '') {
  return {
    q: searchParams.get('q') || '',
    depart: searchParams.get('depart') || '',
    destination: searchParams.get('destination') || '',
    date: searchParams.get('date') || '',
    institution_id: searchParams.get('institution_id') || fallbackInstitution || '',
    places: searchParams.get('places') || '1',
    free: searchParams.get('free') === '1',
    available: searchParams.get('available') === '1',
  }
}

export default function TripSearch({
  endpoint = '/public/trips',
  linkBase = '/trajets',
  showInstitutions = true,
  fallbackInstitutionId = '',
  resultTitle = 'Trajets disponibles',
}) {
  const [searchParams, setSearchParams] = useSearchParams()
  const { t } = useI18n()
  const [mobileFilters, setMobileFilters] = useState(false)
  const [form, setForm] = useState(() => fromParams(searchParams, fallbackInstitutionId))

  const query = searchParams.toString()
  const requestUrl = `${endpoint}${query ? `?${query}` : ''}`
  const { data: trips, meta, loading, error } = useFetch(requestUrl, [requestUrl])
  const { data: institutions } = useFetch(showInstitutions ? '/public/institutions' : null)

  const activeFilters = useMemo(() => {
    let count = 0
    ;['q', 'depart', 'destination', 'date', 'institution_id', 'free', 'available'].forEach((key) => {
      if (searchParams.get(key)) count += 1
    })
    return count
  }, [searchParams])

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const swap = () => setForm((current) => ({ ...current, depart: current.destination, destination: current.depart }))

  const apply = (event) => {
    if (event) event.preventDefault()
    const next = new URLSearchParams()
    if (form.q.trim()) next.set('q', form.q.trim())
    if (form.depart.trim()) next.set('depart', form.depart.trim())
    if (form.destination.trim()) next.set('destination', form.destination.trim())
    if (form.date) next.set('date', form.date)
    if (showInstitutions && form.institution_id) next.set('institution_id', form.institution_id)
    if (form.places && form.places !== '1') next.set('places', form.places)
    if (form.free) next.set('free', '1')
    if (form.available) next.set('available', '1')
    setSearchParams(next)
    setMobileFilters(false)
  }

  const reset = () => {
    setForm(fromParams(new URLSearchParams(), fallbackInstitutionId))
    const next = new URLSearchParams()
    if (fallbackInstitutionId) next.set('institution_id', fallbackInstitutionId)
    setSearchParams(next)
  }

  const goPage = (page) => {
    const next = new URLSearchParams(searchParams)
    next.set('page', String(page))
    setSearchParams(next)
    window.scrollTo({ top: 100, behavior: 'smooth' })
  }

  const results = trips || []

  return (
    <div className="search-layout">
      <aside className={`search-side ${mobileFilters ? 'open' : ''}`} aria-label="Filtres de recherche">
        <div className="search-side-head">
          <h2><Filter size={16} /> {t('common.filters')}</h2>
          <button type="button" onClick={reset}>{t('common.reset')}</button>
        </div>
        <form className="search-fields" onSubmit={apply}>
          <Input
            label={t('common.search')}
            name="q"
            icon={Search}
            placeholder="Ville, campus, conducteur…"
            value={form.q}
            onChange={(event) => update('q', event.target.value)}
          />
          <div style={{ position: 'relative' }}>
            <Input
              label={t('trips.from')}
              name="depart"
              icon={MapPin}
              placeholder="Ex. Mohammedia"
              value={form.depart}
              onChange={(event) => update('depart', event.target.value)}
            />
            <button
              type="button"
              className="icon-btn"
              onClick={swap}
              title="Inverser le départ et la destination"
              style={{ position: 'absolute', insetInlineEnd: 4, top: 25 }}
            >
              <ArrowLeftRight size={15} />
            </button>
          </div>
          <Input
            label={t('trips.to')}
            name="destination"
            icon={MapPin}
            placeholder="Ex. Casablanca"
            value={form.destination}
            onChange={(event) => update('destination', event.target.value)}
          />
          <Input
            label={t('trips.date')}
            name="date"
            type="date"
            min={todayISO()}
            value={form.date}
            onChange={(event) => update('date', event.target.value)}
          />
          {showInstitutions ? (
            <Select
              label="Établissement"
              name="institution_id"
              value={form.institution_id}
              onChange={(event) => update('institution_id', event.target.value)}
            >
              <option value="">Tous les établissements</option>
              {(institutions || []).map((institution) => (
                <option key={institution.id} value={institution.id}>{institution.nom}</option>
              ))}
            </Select>
          ) : null}
          <Select
            label="Places nécessaires"
            name="places"
            value={form.places}
            onChange={(event) => update('places', event.target.value)}
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((number) => (
              <option key={number} value={number}>{number} place{number > 1 ? 's' : ''}</option>
            ))}
          </Select>
          <Checkbox
            label={t('trips.free')}
            checked={form.free}
            onChange={(event) => update('free', event.target.checked)}
          />
          <Checkbox
            label="Uniquement les trajets avec assez de places"
            checked={form.available}
            onChange={(event) => update('available', event.target.checked)}
          />
          <Button type="submit" icon={Search} full>{t('home.search')}</Button>
        </form>
      </aside>

      <section>
        <div className="search-results-head">
          <div>
            <h2>{resultTitle}</h2>
            <span>
              {loading ? t('common.loading') : `${meta?.total ?? results.length} ${t('trips.results')}`}
              {activeFilters ? ` · ${activeFilters} filtre${activeFilters > 1 ? 's' : ''}` : ''}
            </span>
          </div>
          <div className="row">
            <Button
              variant="outline"
              size="sm"
              icon={SlidersHorizontal}
              className="mobile-filter-btn"
              onClick={() => setMobileFilters((value) => !value)}
            >
              {t('common.filters')}
            </Button>
          </div>
        </div>

        {error ? (
          <div className="error-box">
            <strong>Impossible de charger les trajets</strong>
            <span>{error.message}</span>
            <Button variant="outline" onClick={() => window.location.reload()}>Réessayer</Button>
          </div>
        ) : loading ? (
          <div className="search-list">
            {[1, 2, 3].map((key) => (
              <div key={key} className="trip-card">
                <Skeleton height={18} width="60%" />
                <div style={{ height: 16 }} />
                <Skeleton height={14} width="40%" />
                <div style={{ height: 20 }} />
                <Skeleton height={42} width="100%" />
              </div>
            ))}
          </div>
        ) : results.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title={t('trips.empty')}
            text={t('trips.emptyHint')}
            action={<Button variant="outline" onClick={reset}>{t('common.reset')}</Button>}
          />
        ) : (
          <>
            <div className="search-list">
              {results.map((trip) => (
                <TripCard key={trip.id} trip={trip} to={`${linkBase}/${trip.id}`} />
              ))}
            </div>
            <Pagination meta={meta} onPage={goPage} />
          </>
        )}
      </section>
    </div>
  )
}
