import { CatalogueSyncPanel } from '@/components/catalogue-sync-panel';
import { requireAdminPage } from '@/lib/auth/require-admin';
import { requireCatalogueClient } from '@/lib/catalogue-server';
import { catalogueSyncPage } from '@/lib/catalogue-sync';
import { readCatalogueSyncConfiguration } from '@/lib/catalogue-sync-config';
import { getCataloguePublicationReadinessIssue } from '@/lib/catalogue-sync-service';

export const dynamic = 'force-dynamic';

export default async function CatalogueSyncPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage();
  const config = readCatalogueSyncConfiguration(process.env);
  if (!config)
    return (
      <Unavailable
        reason={
          process.env.VERCEL === '1' && process.env.VERCEL_ENV === 'production'
            ? 'Les connexions PostgreSQL de synchronisation Staging et Production doivent être configurées sur Vercel.'
            : 'La configuration serveur de synchronisation source/cible est absente ou invalide.'
        }
      />
    );
  const readinessIssue = await getCataloguePublicationReadinessIssue(config);
  if (readinessIssue) return <Unavailable reason={readinessIssue} />;
  const client = await requireCatalogueClient();
  const { data, error } = await client.rpc('admin_list_catalogue_sync_ready', {
    p_after: '',
    p_limit: 100,
  });
  const page = !error ? catalogueSyncPage(data) : null;
  if (!page)
    return (
      <Unavailable reason="La liste Staging est indisponible ou son format n’est pas reconnu." />
    );
  const params = await searchParams;
  const batchId = typeof params.batch === 'string' ? params.batch : '';
  const payloadDigest = typeof params.digest === 'string' ? params.digest : '';
  const resume =
    /^[0-9a-f-]{36}$/i.test(batchId) && /^[0-9a-f]{64}$/.test(payloadDigest)
      ? { batchId, payloadDigest }
      : null;
  return (
    <div className="max-w-6xl space-y-7">
      <header>
        <p className="text-sm font-semibold text-blue-700">
          Staging → Production
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Publier le catalogue
        </h1>
        <p className="mt-3 max-w-3xl leading-7 text-slate-600">
          Sélectionnez les exercices et modifications approuvés à mettre en
          production, ainsi que les archivages à appliquer. Les brouillons ne
          sont pas publiables.
        </p>
      </header>
      <CatalogueSyncPanel
        initialItems={page.items}
        next={page.next}
        resume={resume}
      />
    </div>
  );
}

function Unavailable({ reason }: { reason: string }) {
  return (
    <section className="card max-w-3xl space-y-3">
      <p className="text-sm font-semibold text-amber-800">
        Publication indisponible
      </p>
      <p className="leading-7 text-slate-700">{reason}</p>
    </section>
  );
}
