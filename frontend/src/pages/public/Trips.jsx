import { PageHero } from '../../layouts/PublicLayout'
import TripSearch from '../../components/TripSearch'
import { useI18n } from '../../context/I18nContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

export default function Trips() {
  useDocumentTitle('Trajets')
  const { t } = useI18n()
  return (
    <>
      <PageHero
        eyebrow="Trajets"
        title={t('trips.title')}
        text={t('trips.subtitle')}
      />
      <section className="section section-sm">
        <div className="container">
          <TripSearch resultTitle="Trajets disponibles" />
        </div>
      </section>
    </>
  )
}
