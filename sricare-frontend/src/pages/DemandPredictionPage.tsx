import { useTranslation } from 'react-i18next'
import AppShell from '../components/AppShell'
import DemandForecastCard from '../components/DemandForecastCard'
import DonorReturnPredictorCard from '../components/DonorReturnPredictorCard'
import MohBenchmarkCard from '../components/MohBenchmarkCard'
import AndhraPradeshPanel from '../components/AndhraPradeshPanel'

export default function DemandPredictionPage() {
  const { t } = useTranslation()
  return (
    <AppShell
      title={t('analytics.pageTitle')}
      subtitle={t('analytics.pageSubtitle')}
      width="xl"
      back={{ to: '/dashboard', label: t('common.dashboard') }}
    >
      <DemandForecastCard bankId="" />
      <div className="space-y-6">
        <MohBenchmarkCard />
        <DonorReturnPredictorCard />
        <AndhraPradeshPanel />
      </div>
    </AppShell>
  )
}
