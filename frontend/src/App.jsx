import { Routes, Route } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import DashboardPage from './pages/DashboardPage'
import HoldingsPage from './pages/HoldingsPage'
import AddHoldingPage from './pages/AddHoldingPage'
import FundDetailPage from './pages/FundDetailPage'
import FundSearchPage from './pages/FundSearchPage'
import StrategiesPage from './pages/StrategiesPage'
import SignalsPage from './pages/SignalsPage'
import TradesPage from './pages/TradesPage'

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/holdings" element={<HoldingsPage />} />
        <Route path="/add" element={<AddHoldingPage />} />
        <Route path="/funds/search" element={<FundSearchPage />} />
        <Route path="/funds/:code" element={<FundDetailPage />} />
        <Route path="/signals" element={<SignalsPage />} />
        <Route path="/strategies" element={<StrategiesPage />} />
        <Route path="/trades" element={<TradesPage />} />
      </Route>
    </Routes>
  )
}
