/**
 * Unit Tests — Family Service (Domain)
 * Tests family CRUD and member management
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { Family, FamilyMembership } from '@/domains/family/entities';
import { FamilyService } from '@/domains/family/service';
import type { IFamilyRepository } from '@/domains/family/repository';

describe('Family Service', () => {
  let mockRepo: IFamilyRepository;
  let service: FamilyService;

  beforeEach(() => {
    let idCounter = 0;
    const families = new Map<string, Family>();
    const memberships = new Map<string, FamilyMembership>();

    mockRepo = {
      findById: (id) => Promise.resolve(families.get(id) ?? null),
      findByOwnerId: (ownerId) =>
        Promise.resolve([...families.values()].filter((family) => family.ownerId === ownerId)),
      create: (family) => {
        const created: Family = {
          ...family,
          id: `family-${++idCounter}`,
          createdAt: Date.now(),
        };
        families.set(created.id, created);
        return Promise.resolve(created);
      },
      update: (id, updates) => {
        const family = families.get(id);
        if (!family) return Promise.resolve(null);
        const updated: Family = { ...family, ...updates, id: family.id };
        families.set(id, updated);
        return Promise.resolve(updated);
      },
      delete: (id, ownerId) => {
        const family = families.get(id);
        if (!family || family.ownerId !== ownerId) return Promise.resolve(false);
        families.delete(id);
        return Promise.resolve(true);
      },
      getMembers: (familyId) =>
        Promise.resolve(
          [...memberships.values()].filter((membership) => membership.familyId === familyId),
        ),
      addMember: (familyId, membership) => {
        const now = Date.now();
        const created: FamilyMembership = {
          ...membership,
          id: `mem-${++idCounter}`,
          familyId,
          createdAt: now,
          joinedAt: now,
        };
        memberships.set(created.id, created);
        return Promise.resolve(created);
      },
      removeMember: (familyId, accountId) => {
        let removed = false;
        for (const [id, membership] of memberships) {
          if (membership.familyId === familyId && membership.accountId === accountId) {
            memberships.delete(id);
            removed = true;
          }
        }
        return Promise.resolve(removed);
      },
    };

    service = new FamilyService(mockRepo);
  });

  it('should create a family with owner', async () => {
    const family = await service.create('user-1', 'The Smiths');

    expect(family).toBeDefined();
    expect(family.name).toBe('The Smiths');
    expect(family.ownerId).toBe('user-1');
    expect(family.color).toBe('#E91E8C');
  });

  it('should find family by id', async () => {
    const family = await service.create('user-1', 'Test Family');
    const found = await service.findById(family.id);

    expect(found).not.toBeNull();
    expect(found!.name).toBe('Test Family');
  });

  it('should add a member to family', async () => {
    const family = await service.create('user-1', 'Test Family');
    const member = await service.addMember(family.id, 'user-2', 'member');

    expect(member).toBeDefined();
    expect(member.familyId).toBe(family.id);
    expect(member.accountId).toBe('user-2');
    expect(member.role).toBe('member');
  });

  it('should get family members', async () => {
    const family = await service.create('user-1', 'Test Family');
    await service.addMember(family.id, 'user-2', 'member');
    await service.addMember(family.id, 'user-3', 'admin');

    const members = await service.getMembers(family.id);
    expect(members).toHaveLength(3); // owner + 2 members
  });

  it('should not allow non-owner to delete family', async () => {
    const family = await service.create('user-1', 'Test Family');
    const deleted = await service.deleteFamily(family.id, 'user-2');

    expect(deleted).toBe(false);
  });

  it('should allow owner to delete family', async () => {
    const family = await service.create('user-1', 'Test Family');
    const deleted = await service.deleteFamily(family.id, 'user-1');

    expect(deleted).toBe(true);
    const found = await service.findById(family.id);
    expect(found).toBeNull();
  });

  it('should not allow removing owner', async () => {
    const family = await service.create('user-1', 'Test Family');
    const removed = await service.removeMember(family.id, 'user-1');

    expect(removed).toBe(false);
  });

  it('should allow removing non-owner member', async () => {
    const family = await service.create('user-1', 'Test Family');
    await service.addMember(family.id, 'user-2', 'member');
    const removed = await service.removeMember(family.id, 'user-2');

    expect(removed).toBe(true);
  });
});
