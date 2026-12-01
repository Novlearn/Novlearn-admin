import { ContentOverview } from '@/components/content-overview';
import { readStatisticsPeriod } from '@/lib/activity-statistics';
import { requireCatalogueClient } from '@/lib/catalogue-server';
import { loadContentOverview } from '@/lib/dashboard-server';
import { loadProductionActivity } from '@/lib/production-api';

export default async function AdminHome() {
  const client = await requireCatalogueClient();
  const filter = readStatisticsPeriod(new URLSearchParams());
  const [data, activity] = await Promise.all([
    loadContentOverview(client),
    filter.ok ? loadProductionActivity(filter.period).catch(() => null) : null,
  ]);
  return <ContentOverview data={data} activity={activity?.totals ?? null} />;
}
