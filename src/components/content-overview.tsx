import Link from 'next/link';
import {
  recordedSuccessRate,
  type ActivityCounts,
} from '@/lib/activity-statistics';
import { editorialLabels } from '@/lib/catalogue';
import {
  dashboardStatuses,
  formatCount,
  type ContentOverview as Overview,
} from '@/lib/dashboard';

export function ContentOverview({
  data,
  activity,
}: {
  data: Overview | null;
  activity: ActivityCounts | null;
}) {
  const metrics = activity
    ? ([
        ['Comptes actifs', formatCount(activity.activeAccounts)],
        ['Nouvelles inscriptions', formatCount(activity.accountsCreated)],
        ['Tentatives d’exercice', formatCount(activity.exerciseAttempts)],
        [
          'Taux de réussite des exercices',
          recordedSuccessRate(activity.correct, activity.incorrect),
        ],
      ] as const)
    : null;
  return (
    <>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">
          Vue d’ensemble
        </h1>
        <form action="/admin" method="get">
          <button
            type="submit"
            className="text-sm font-semibold text-brand-700 underline underline-offset-4"
          >
            Actualiser les indicateurs
          </button>
        </form>
      </div>
      <section className="mt-8" aria-labelledby="activity-title">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 id="activity-title" className="text-xl font-semibold">
              Activité NovLearn
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Production · 30 derniers jours · hors comptes invités
            </p>
          </div>
          <Link
            href="/admin/statistics"
            className="text-sm font-semibold text-brand-700 underline underline-offset-4"
          >
            Voir les statistiques détaillées
          </Link>
        </div>
        {metrics ? (
          <dl className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map(([label, value]) => (
              <div className="card" key={label}>
                <dt className="font-medium text-slate-600">{label}</dt>
                <dd className="mt-3 text-3xl font-semibold tabular-nums">
                  {value ?? (
                    <>
                      <span aria-hidden="true">—</span>
                      <span className="sr-only">Non calculable</span>
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="card mt-5 text-slate-600" role="status">
            Statistiques de Production indisponibles.
          </p>
        )}
      </section>
      <section className="mt-8" aria-labelledby="catalog-title">
        <h2 id="catalog-title" className="text-xl font-semibold">
          Catalogue pédagogique
        </h2>
        <p className="mt-1 text-sm text-slate-600">Staging</p>
        {data ? (
          <dl className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {dashboardStatuses
              .filter((status) => status !== 'ready')
              .map((status) => (
                <div className="card" key={status}>
                  <dt>
                    <Link
                      className="font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 hover:text-brand-700"
                      href={`/admin/exercises?status=${status}`}
                    >
                      {editorialLabels[status]}
                    </Link>
                  </dt>
                  <dd className="mt-3 text-3xl font-semibold tabular-nums">
                    {formatCount(
                      status === 'approved'
                        ? String(
                            BigInt(data.catalogue.approved) +
                              BigInt(data.catalogue.ready),
                          )
                        : data.catalogue[status],
                    )}
                  </dd>
                </div>
              ))}
          </dl>
        ) : (
          <div className="card mt-5" role="status">
            <h3 className="font-semibold">Indicateurs Staging indisponibles</h3>
            <p className="mt-3 leading-7 text-slate-600">
              Le relevé n’a pas pu être chargé. Aucun nombre n’est affiché tant
              que les données ne sont pas disponibles.
            </p>
            <Link
              className="mt-4 inline-block font-medium text-brand-700 underline"
              href="/admin/exercises"
            >
              Accéder au catalogue
            </Link>
          </div>
        )}
      </section>
    </>
  );
}
