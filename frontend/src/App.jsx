import { Link, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { Wrench } from 'lucide-react'
import PublicLayout from './layouts/PublicLayout'
import AuthLayout from './layouts/AuthLayout'
import DashboardLayout from './layouts/DashboardLayout'
import ProtectedRoute from './components/ProtectedRoute'
import { useAuth } from './context/AuthContext'
import { useSettings } from './context/SettingsContext'

// Public
import Home from './pages/public/Home'
import Trips from './pages/public/Trips'
import TripDetail from './pages/public/TripDetail'
import Institutions from './pages/public/Institutions'
import HowItWorks from './pages/public/HowItWorks'
import About from './pages/public/About'
import Contact from './pages/public/Contact'
import Legal from './pages/public/Legal'
import DriverProfile from './pages/public/DriverProfile'
import NotFound from './pages/public/NotFound'

// Auth
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import ForgotPassword from './pages/auth/ForgotPassword'
import ResetPassword from './pages/auth/ResetPassword'
import VerifyEmail from './pages/auth/VerifyEmail'

// Member
import MemberDashboard from './pages/member/Dashboard'
import SearchTrips from './pages/member/SearchTrips'
import Reservations from './pages/member/Reservations'
import ReservationDetail from './pages/member/ReservationDetail'
import MemberReviews from './pages/member/Reviews'
import MemberReports from './pages/member/Reports'
import Notifications from './pages/member/Notifications'
import Profile from './pages/member/Profile'
import BecomeDriver from './pages/member/BecomeDriver'

// Driver
import DriverDashboard from './pages/driver/Dashboard'
import DriverTrips from './pages/driver/Trips'
import TripForm from './pages/driver/TripForm'
import TripReservations from './pages/driver/TripReservations'
import DriverRequests from './pages/driver/Requests'
import DriverVehicles from './pages/driver/Vehicles'
import DriverReviews from './pages/driver/Reviews'

// Admin (global)
import AdminDashboard from './pages/admin/Dashboard'
import AdminMembers from './pages/admin/Members'
import AdminMemberDetail from './pages/admin/MemberDetail'
import AdminDrivers from './pages/admin/Drivers'
import AdminVehicles from './pages/admin/Vehicles'
import AdminTrips from './pages/admin/Trips'
import AdminReservations from './pages/admin/Reservations'
import AdminReports from './pages/admin/Reports'
import AdminReviews from './pages/admin/Reviews'
import AdminAudit from './pages/admin/Audit'
import AdminAnnouncements from './pages/admin/Announcements'
import AdminInstitutions from './pages/super/Institutions'
import AdminInstitutionDetail from './pages/super/InstitutionDetail'
import AdminInstitutionForm from './pages/super/InstitutionForm'
import AdminSettings from './pages/super/Settings'
import AdminMessages from './pages/super/Messages'

function Area({ roles, children }) {
  return <ProtectedRoute roles={roles}>{children}</ProtectedRoute>
}

function DriverArea() {
  return (
    <Area roles={['CONDUCTOR']}>
      <Outlet />
    </Area>
  )
}

function AdminArea() {
  return (
    <Area roles={['ADMIN']}>
      <Outlet />
    </Area>
  )
}

const AUTH_PATHS = new Set([
  '/connexion',
  '/inscription',
  '/mot-de-passe-oublie',
  '/reinitialiser-mot-de-passe',
  '/verifier-email',
])

function MaintenanceGate({ children }) {
  const settings = useSettings()
  const { user } = useAuth()
  const location = useLocation()
  const staff = !!user && user.roles?.includes('ADMIN')

  if (settings?.maintenance_mode && !staff && !AUTH_PATHS.has(location.pathname)) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--cream)', padding: 20 }}>
        <section className="notfound" style={{ minHeight: 'auto' }}>
          <Wrench size={44} className="muted" />
          <h1>Maintenance en cours</h1>
          <p>
            La plateforme {settings.platform_name || 'DINI M3AK'} est momentanement indisponible.
            Merci de reessayer dans quelques instants.
          </p>
          <div className="row row-wrap">
            <button type="button" className="btn btn-dark" onClick={() => window.location.reload()}>
              Reessayer
            </button>
            <Link to="/connexion" className="btn btn-outline">Espace administrateur</Link>
          </div>
        </section>
      </div>
    )
  }
  return children
}

export default function App() {
  return (
    <MaintenanceGate>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/trajets" element={<Trips />} />
          <Route path="/trajets/:id" element={<TripDetail />} />
          <Route path="/etablissements" element={<Institutions />} />
          <Route path="/comment-ca-marche" element={<HowItWorks />} />
          <Route path="/a-propos" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/confidentialite" element={<Legal kind="privacy" />} />
          <Route path="/conditions" element={<Legal kind="terms" />} />
          <Route path="/conducteurs/:id" element={<DriverProfile />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route element={<AuthLayout />}>
          <Route path="/connexion" element={<Login />} />
          <Route path="/inscription" element={<Register />} />
          <Route path="/mot-de-passe-oublie" element={<ForgotPassword />} />
          <Route path="/reinitialiser-mot-de-passe" element={<ResetPassword />} />
          <Route path="/verifier-email" element={<VerifyEmail />} />
        </Route>

        <Route element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
          <Route path="/membre" element={<MemberDashboard />} />
          <Route path="/membre/rechercher" element={<SearchTrips />} />
          <Route path="/membre/reservations" element={<Reservations />} />
          <Route path="/membre/reservations/:id" element={<ReservationDetail />} />
          <Route path="/membre/evaluations" element={<MemberReviews />} />
          <Route path="/membre/signalements" element={<MemberReports />} />
          <Route path="/membre/notifications" element={<Notifications />} />
          <Route path="/membre/profil" element={<Profile />} />
          <Route path="/membre/devenir-conducteur" element={<BecomeDriver />} />
          <Route path="/membre/trajets/:id" element={<TripDetail embedded />} />

          <Route element={<DriverArea />}>
            <Route path="/conducteur" element={<DriverDashboard />} />
            <Route path="/conducteur/trajets" element={<DriverTrips />} />
            <Route path="/conducteur/trajets/nouveau" element={<TripForm />} />
            <Route path="/conducteur/trajets/:id/modifier" element={<TripForm />} />
            <Route path="/conducteur/trajets/:id/reservations" element={<TripReservations />} />
            <Route path="/conducteur/demandes" element={<DriverRequests />} />
            <Route path="/conducteur/vehicules" element={<DriverVehicles />} />
            <Route path="/conducteur/avis" element={<DriverReviews />} />
          </Route>

          <Route element={<AdminArea />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/membres" element={<AdminMembers />} />
            <Route path="/admin/membres/:id" element={<AdminMemberDetail />} />
            <Route path="/admin/conducteurs" element={<AdminDrivers />} />
            <Route path="/admin/vehicules" element={<AdminVehicles />} />
            <Route path="/admin/trajets" element={<AdminTrips />} />
            <Route path="/admin/reservations" element={<AdminReservations />} />
            <Route path="/admin/signalements" element={<AdminReports />} />
            <Route path="/admin/avis" element={<AdminReviews />} />
            <Route path="/admin/audit" element={<AdminAudit />} />
            <Route path="/admin/etablissements" element={<AdminInstitutions />} />
            <Route path="/admin/etablissements/nouveau" element={<AdminInstitutionForm />} />
            <Route path="/admin/etablissements/:id" element={<AdminInstitutionDetail />} />
            <Route path="/admin/etablissements/:id/modifier" element={<AdminInstitutionForm />} />
            <Route path="/admin/annonces" element={<AdminAnnouncements />} />
            <Route path="/admin/messages" element={<AdminMessages />} />
            <Route path="/admin/parametres" element={<AdminSettings />} />
          </Route>
        </Route>
      </Routes>
    </MaintenanceGate>
  )
}
