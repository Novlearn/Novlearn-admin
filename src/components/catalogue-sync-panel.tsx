'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { isFingerprint } from '@/lib/catalogue';
import {
  catalogueSyncPage,
  catalogueSyncReceipt,
  type CatalogueSyncCandidate,
} from '@/lib/catalogue-sync';

type Batch = { batchId: string; payloadDigest: string };
const publicationPath = '/admin/catalogue-sync';
const apiPath = '/api/admin/catalogue-sync';
const batchSize = 100;

async function request(url: string, body?: unknown) {
  const response = await fetch(url, {
    cache: 'no-store',
    redirect: 'error',
    ...(body === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.error)
    throw new Error(result?.error ?? 'Publication indisponible.');
  return result?.result;
}

function rememberBatch(batch: Batch | null) {
  const search = batch
    ? '?' +
      new URLSearchParams({ batch: batch.batchId, digest: batch.payloadDigest })
    : '';
  window.history.replaceState(
    window.history.state,
    '',
    publicationPath + search,
  );
}

export function CatalogueSyncPanel({
  initialItems,
  next,
  resume = null,
}: {
  initialItems: CatalogueSyncCandidate[];
  next: string | null;
  resume?: Batch | null;
}) {
  const router = useRouter();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(resume);
  const [receipts, setReceipts] = useState<
    { batchId: string; count: number }[]
  >([]);
  const [error, setError] = useState('');
  const [finished, setFinished] = useState(false);
  const [blocked, setBlocked] = useState(
    initialItems.filter((item) => item.status === 'blocked').length,
  );
  const [total, setTotal] = useState<number | null>(null);
  const confirmed = receipts.reduce((sum, receipt) => sum + receipt.count, 0);
  const canPublish =
    Boolean(next) || initialItems.some((item) => item.status !== 'blocked');

  function acceptReceipt(result: unknown, batch: Batch) {
    const receipt = catalogueSyncReceipt(result, batch.batchId);
    if (!receipt)
      throw new Error(
        'Reçu Production non confirmé. Vérifiez le résultat du lot.',
      );
    setReceipts((previous) => [
      ...previous,
      { batchId: receipt.batchId, count: receipt.items.length },
    ]);
    rememberBatch(null);
    setPending(null);
  }

  async function publishAll() {
    if (running.current || pending) return;
    running.current = true;
    setBusy(true);
    setError('');
    setReceipts([]);
    setTotal(null);
    setFinished(false);
    try {
      // Read the entire queue before committing: successful batches remove rows from it.
      const items: CatalogueSyncCandidate[] = [];
      const cursors = new Set<string>();
      let cursor: string | null = '';
      while (cursor !== null) {
        if (cursors.has(cursor))
          throw new Error('La liste Staging n’a pas pu être parcourue.');
        cursors.add(cursor);
        const page = catalogueSyncPage(
          await request(apiPath + '?after=' + encodeURIComponent(cursor)),
        );
        if (!page) throw new Error('La liste Staging n’a pas pu être lue.');
        items.push(...page.items);
        cursor = page.next;
      }
      const ready = items.filter((item) => item.status !== 'blocked');
      setBlocked(items.length - ready.length);
      setTotal(ready.length);
      for (let offset = 0; offset < ready.length; offset += batchSize) {
        const batchId = crypto.randomUUID();
        const plan = await request(apiPath, {
          action: 'prepare',
          batchId,
          items: ready.slice(offset, offset + batchSize),
        });
        if (plan?.batchId !== batchId || !isFingerprint(plan?.payloadDigest))
          throw new Error('Le lot n’a pas pu être préparé.');
        const batch = { batchId, payloadDigest: plan.payloadDigest };
        rememberBatch(batch);
        setPending(batch);
        const result = await request(apiPath, { action: 'confirm', ...batch });
        if (result?.state !== 'committed')
          throw new Error(
            'Résultat incertain. Vérifiez le lot avant de poursuivre.',
          );
        acceptReceipt(result.receipt, batch);
      }
      setFinished(true);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : 'Publication interrompue.',
      );
    } finally {
      running.current = false;
      setBusy(false);
      router.refresh();
    }
  }

  async function recover() {
    if (running.current || !pending) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await request(apiPath, { action: 'recover', ...pending });
      if (result?.state === 'committed') {
        acceptReceipt(result.receipt, pending);
      } else if (result?.state === 'failed') {
        rememberBatch(null);
        setPending(null);
        setError('Production confirme que ce lot n’a pas été appliqué.');
      } else {
        throw new Error('Le résultat du lot reste incertain.');
      }
      router.refresh();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Vérification indisponible.',
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="card max-w-3xl space-y-4">
      <h2 className="text-xl font-semibold">Changements approuvés</h2>
      <p className="text-sm leading-6 text-slate-600">
        Les changements prêts et les archivages en attente sont envoyés en
        production. Les brouillons et les éléments bloqués sont ignorés.
      </p>
      {blocked > 0 && (
        <p className="text-sm text-amber-900">
          {blocked}
          {next && total === null ? '+' : ''} élément(s) bloqué(s), non
          publié(s).
        </p>
      )}
      <p role="status" className="text-sm text-slate-700">
        {busy && total === null && !pending && 'Chargement des changements…'}
        {busy && total !== null && 'Publication en cours… '}
        {confirmed > 0 &&
          (total === null ? confirmed : confirmed + ' / ' + total) +
            ' changement(s) confirmé(s) en production.'}
        {((finished && total === 0) ||
          (!canPublish && !pending && confirmed === 0 && !busy)) &&
          'Aucun changement prêt à publier.'}
      </p>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {pending ? (
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={() => void recover()}
        >
          {busy ? 'Traitement du lot…' : 'Vérifier le résultat du lot'}
        </button>
      ) : (
        <button
          type="button"
          className="button"
          disabled={busy || !canPublish}
          onClick={() => void publishAll()}
        >
          Publier tous les changements prêts
        </button>
      )}
      {receipts.length > 0 && (
        <details className="text-sm text-slate-600">
          <summary className="cursor-pointer">Lots confirmés</summary>
          <ul className="mt-2 space-y-1">
            {receipts.map((receipt) => (
              <li key={receipt.batchId} className="break-all font-mono text-xs">
                {receipt.batchId} · {receipt.count} changement(s)
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
