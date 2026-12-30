import { it, expect } from 'vite-plus/test';

import { handleAssignment } from '../../../previews/entity-picker/assignment';
it('authorizes an assignment, replays the receipt and rejects a concurrent stale write', async () => {
  const url =
    'https://example.invalid/api/assignment-demo?case=' + crypto.randomUUID();

  const read = () => handleAssignment(new Request(url));

  const assign = (owner: string, requestId = crypto.randomUUID()) =>
    handleAssignment(
      new Request(url, {
        method: 'POST',
        body: JSON.stringify({ owner, revision: 1, requestId }),
      }),
    );

  expect(await (await read()).json()).toEqual({ owner: 'p1', revision: 1 });
  expect((await assign('p3')).status).toBe(403);
  const id = crypto.randomUUID();
  const [first, second] = await Promise.all([assign('p2', id), assign('p1')]);
  expect([first.status, second.status]).toEqual([200, 409]);

  expect(await (await assign('p2', id)).json()).toEqual({
    owner: 'p2',
    revision: 2,
  });

  expect((await assign('p1', id)).status).toBe(409);
  expect(await (await read()).json()).toEqual({ owner: 'p2', revision: 2 });
});
