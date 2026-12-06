import { expect, it, vi } from 'vitest';
import { CatalogueSyncService } from '@/lib/catalogue-sync-service';
import { createPublicationPgPools } from '@/lib/publication-pg';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/publication-pg', () => ({ createPublicationPgPools: vi.fn() }));

it.each([
  ['40001', 'failed'],
  ['42501', 'unavailable'],
])(
  'recovers confirmed target absence after journal error %s',
  async (code, outcome) => {
    const batchId = 'f1000000-0000-4000-8000-000000000001';
    const payloadDigest = 'a'.repeat(64);
    const source = {
      query: vi
        .fn()
        .mockResolvedValueOnce({ rows: [{ digest: 'b'.repeat(64) }] })
        .mockRejectedValue(
          Object.assign(new Error('journal rejected transition'), { code }),
        ),
      release: vi.fn(),
    };
    const target = {
      query: vi
        .fn()
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({
          rows: [
            { observation: { batchId, payloadDigest, state: 'not_applied' } },
          ],
        })
        .mockResolvedValueOnce({ rows: [{ unlocked: true }] }),
      release: vi.fn(),
    };
    vi.mocked(createPublicationPgPools).mockReturnValue({
      source: async () => source,
      target: async () => target,
      close: async () => {},
    });
    const service = new CatalogueSyncService(
      {
        getVerifiedUser: async () => ({ id: batchId, isAnonymous: false }),
        getProfileRole: async () => 'admin',
        signIn: async () => false,
        signOut: async () => true,
      },
      {} as ConstructorParameters<typeof CatalogueSyncService>[1],
      {
        targetKey: 'local-http-fixture',
        source: { url: 'unused' },
        target: { url: 'unused' },
      },
    );

    const result = service.recover(batchId, batchId, payloadDigest);
    if (outcome === 'failed') {
      await expect(result).resolves.toEqual({ state: 'failed', receipt: null });
    } else {
      await expect(result).rejects.toMatchObject({ code: 'unavailable' });
    }
    expect(target.release).toHaveBeenCalledWith(false);
  },
);
