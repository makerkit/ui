// In-memory application example. Call scope inside the transaction from the
// authenticated session. The browser never supplies these fields or grants.
import { reportError, type Catalog } from '../../components/metrics/src/model';
import {
  runReport,
  type Deal,
  type Report,
} from '../../previews/metrics/sales';
type Scope = {
  tenant: string;
  actor: string;
  catalog: Catalog;
  manageTeam: boolean;
  readDeals: () => Deal[];
};

type Saved = {
  tenant: string;
  owner: string;
  team: boolean;
  revision: number;
  definition: Report;
};
export function reportStore(scope: () => Scope) {
  const saved = new Map<string, Saved>();

  function find(s: Scope, id: string) {
    const record = saved.get(id);

    if (
      !record ||
      record.tenant !== s.tenant ||
      (!record.team && record.owner !== s.actor)
    )
      throw Error('Unavailable');

    return record;
  }

  function checked(s: Scope, definition: unknown) {
    if (reportError(definition, s.catalog)) throw Error('Unavailable');
    return structuredClone(definition as Report);
  }

  return {
    create(definition: unknown, team = false) {
      const s = scope();
      if (team && !s.manageTeam) throw Error('Unavailable');
      const id = crypto.randomUUID();

      saved.set(id, {
        tenant: s.tenant,
        owner: s.actor,
        team,
        revision: 1,
        definition: checked(s, definition),
      });

      return { id, revision: 1 };
    },
    update(id: string, revision: number, definition: unknown) {
      const s = scope();
      const record = find(s, id);
      if (record.team && !s.manageTeam) throw Error('Unavailable');
      if (record.revision !== revision) throw Error('Conflict');
      // Retain a retired definition for recovery until an explicit replacement.
      checked(s, record.definition);
      record.definition = checked(s, definition);
      return ++record.revision;
    },
    // Re-read grants even if a worker queued delivery before revocation.
    run(id: string) {
      const s = scope();
      const record = find(s, id);
      const definition = checked(s, record.definition);
      return runReport(s.readDeals(), definition);
    },
  };
}
