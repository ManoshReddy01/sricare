import { Routes, Route } from 'react-router-dom'
import { LanguageProvider } from './context/LanguageContext'
import GetStarted from './pages/GetStarted'
import Login from './pages/Login'
import Signup from './pages/Signup'
import SignupForm from './pages/SignupForm'
import ForgotPassword from './pages/ForgotPassword'
import Dashboard from './pages/Dashboard'
import PatientDashboard from './pages/PatientDashboard'
import DonorDashboard from './pages/DonorDashboard'
import RequestBlood from './pages/RequestBlood'
import ViewRecords from './pages/ViewRecords'
import AddPatientRecord from './pages/AddPatientRecord'
import BloodBankDashboard from './pages/BloodBankDashboard'
import DonorRequests from './pages/DonorRequests'
import HospitalSearch from './pages/HospitalSearch'
import HospitalPatientDetail from './pages/HospitalPatientDetail'
import AdminDashboard from './pages/AdminDashboard'
import DemandPredictionPage from './pages/DemandPredictionPage'
import ReportChatPage from './pages/ReportChatPage'
import ProtectedRoute from './ProtectedRoute'

function App() {
  return (
    <LanguageProvider>
      <Routes>
        <Route path="/" element={<GetStarted />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/signup/:role" element={<SignupForm />} />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/patient/dashboard"
          element={
            <ProtectedRoute allowedRoles={['PATIENT']}>
              <PatientDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/donor/dashboard"
          element={
            <ProtectedRoute allowedRoles={['DONOR']}>
              <DonorDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/request-blood"
          element={
            <ProtectedRoute allowedRoles={['PATIENT']}>
              <RequestBlood />
            </ProtectedRoute>
          }
        />

        <Route
          path="/my-records"
          element={
            <ProtectedRoute allowedRoles={['PATIENT']}>
              <ViewRecords />
            </ProtectedRoute>
          }
        />

        <Route
          path="/hospital/add-record"
          element={
            <ProtectedRoute allowedRoles={['HOSPITAL']}>
              <AddPatientRecord />
            </ProtectedRoute>
          }
        />

        <Route
          path="/hospital/search"
          element={
            <ProtectedRoute allowedRoles={['HOSPITAL']}>
              <HospitalSearch />
            </ProtectedRoute>
          }
        />

        <Route
          path="/hospital/patient/:patientId"
          element={
            <ProtectedRoute allowedRoles={['HOSPITAL']}>
              <HospitalPatientDetail />
            </ProtectedRoute>
          }
        />

        <Route
          path="/bloodbank/dashboard"
          element={
            <ProtectedRoute allowedRoles={['BLOODBANK']}>
              <BloodBankDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/donor/requests"
          element={
            <ProtectedRoute allowedRoles={['DONOR']}>
              <DonorRequests />
            </ProtectedRoute>
          }
        />

        <Route
          path="/ai-report-chat"
          element={
            <ProtectedRoute>
              <ReportChatPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/demand-prediction"
          element={
            <ProtectedRoute allowedRoles={['ADMIN', 'HOSPITAL', 'BLOODBANK']}>
              <DemandPredictionPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
      </Routes>
    </LanguageProvider>
  )
}

export default App
