import { Search } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import TripSearch from '../../components/TripSearch'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

export default function SearchTrips() {
  useDocumentTitle('Rechercher un trajet')
  return (
    <>
      <PageHeader
        title="Rechercher un trajet"
        text="Les trajets affichés sont proposés par les membres de votre établissement."
        actions={<span className="badge badge-lime"><Search size={13} /> Réservation sécurisée</span>}
      />
      <TripSearch
        endpoint="/trips"
        linkBase="/membre/trajets"
        showInstitutions={false}
        resultTitle="Trajets dans votre établissement"
      />
    </>
  )
}
