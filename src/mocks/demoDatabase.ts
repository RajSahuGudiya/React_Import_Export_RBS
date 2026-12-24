import type { RoleApplication, ServletNode } from '@/types/servlet';
import { seedApplications } from './data/applications';
import { seedRoles } from './data/roles';
import { currentId, resumeIdsAfter } from './nodeFactory';
import { buildRbsChildren, grantEverything } from './rbsCatalog';

const STORAGE_KEY = 'tri2-demo-database';
const VERSION = 1;

export interface DemoRole {
  name: string;
  applications: RoleApplication[];
}

interface DemoData {
  version: number;
  lastId: number;
  applications: ServletNode[];
  roles: DemoRole[];
}

const objectOf = (node: ServletNode) => node.object as Record<string, unknown>;

function seed(): DemoData {
  const applications = seedApplications();
  const byName = (name: string) => {
    const found = applications.find((entry) => entry.nodeName === name);
    if (!found) throw new Error(`Demo role refers to an unknown application: ${name}`);
    return found;
  };
  const roles = seedRoles().map((role) => ({
    name: role.name,
    applications: [
      ...(role.applications ?? []).map((name) =>
        grantEverything(byName(name), buildRbsChildren(byName(name))),
      ),
      ...(role.emptyApplications ?? []).map((name) => grantEverything(byName(name), [])),
    ],
  }));
  return { version: VERSION, lastId: currentId(), applications, roles };
}

/** The demo data, kept in localStorage so changes survive a page refresh. */
class DemoDatabase {
  private data: DemoData;

  constructor() {
    this.data = this.read() ?? seed();
    resumeIdsAfter(this.data.lastId);
  }

  get applications(): ServletNode[] {
    return this.data.applications;
  }

  get roles(): DemoRole[] {
    return this.data.roles;
  }

  findApplication(name: unknown): ServletNode | undefined {
    return this.data.applications.find((entry) => entry.nodeName === name);
  }

  findRole(name: unknown): DemoRole | undefined {
    return this.data.roles.find((entry) => entry.name === name);
  }

  removeApplication(target: ServletNode): void {
    const id = objectOf(target).APPLICATION_ID;
    this.data.applications = this.data.applications.filter((entry) => entry !== target);
    for (const role of this.data.roles) {
      role.applications = role.applications.filter((entry) => entry.APPLICATION_ID !== id);
    }
  }

  removeRoles(names: unknown[]): number {
    const before = this.data.roles.length;
    this.data.roles = this.data.roles.filter((role) => !names.includes(role.name));
    return before - this.data.roles.length;
  }

  /** Writes the current state. A full or blocked storage only means the change lasts for this visit. */
  save(): void {
    this.data.lastId = currentId();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Demo data still works from memory
    }
  }

  reset(): void {
    localStorage.removeItem(STORAGE_KEY);
    this.data = seed();
  }

  private read(): DemoData | null {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as DemoData | null;
      return stored?.version === VERSION ? stored : null;
    } catch {
      return null;
    }
  }
}

export const demoDatabase = new DemoDatabase();
