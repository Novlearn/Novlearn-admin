import { describe, expect, it, vi } from 'vitest';
import { cataloguePublicationReadinessIssue } from '@/lib/catalogue-sync-service';

vi.mock('server-only', () => ({}));

function publicationPools() {
  const source = { query: vi.fn(), release: vi.fn() };
  const target = {
    query: vi.fn().mockResolvedValue({
      rows: [{ contract: 'atomic-catalogue-target-v1' }],
    }),
    release: vi.fn(),
  };
  return {
    source,
    target,
    pools: {
      source: vi.fn().mockResolvedValue(source),
      target: vi.fn().mockResolvedValue(target),
    },
  };
}

describe('publication readiness', () => {
  it('requires both SQL connections and the target contract', async () => {
    const { pools, source, target } = publicationPools();

    expect(await cataloguePublicationReadinessIssue(pools)).toBe('');
    expect(source.release).toHaveBeenCalledOnce();
    expect(target.release).toHaveBeenCalledOnce();
  });

  it('reports both connection failures without exposing raw error details', async () => {
    const { pools } = publicationPools();
    pools.source.mockRejectedValue(new Error('source connection details'));
    pools.target.mockRejectedValue(new Error('target connection details'));

    const issue = await cataloguePublicationReadinessIssue(pools);

    expect(issue).toContain('journal de publication Staging');
    expect(issue).toContain('connexion SQL Production');
    expect(issue).not.toContain('connection details');
  });

  it('distinguishes a target contract failure from a connection failure', async () => {
    const { pools, target } = publicationPools();
    target.query.mockRejectedValue(new Error('permission denied'));

    const issue = await cataloguePublicationReadinessIssue(pools);

    expect(issue).toContain('atomic-catalogue-target-v1');
    expect(issue).not.toContain('permission denied');
    expect(target.release).toHaveBeenCalledOnce();
  });
});
