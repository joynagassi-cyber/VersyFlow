/**
 * Unit Tests — Family Invitation Service (Domain)
 * Tests token generation, validation, and lifecycle
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { Family, FamilyMembership } from '@/domains/family/entities';
import type { IFamilyRepository } from '@/domains/family/repository';
import type { FamilyInvitation } from '@/domains/family-invitation/entities';
import type { IFamilyInvitationRepository } from '@/domains/family-invitation/repository';
import { FamilyInvitationService } from '@/domains/family-invitation/service';
import {
  generateQRPayload,
  parseQRPayload,
  extractTokenFromQR,
  formatTokenDisplay,
} from '@/services/qr-generator';

describe('Family Invitation Service', () => {
  let invitations: Map<string, FamilyInvitation>;
  let mockRepo: IFamilyInvitationRepository;
  let mockFamilyRepo: IFamilyRepository;
  let service: FamilyInvitationService;

  beforeEach(() => {
    let invitationIdCounter = 0;
    invitations = new Map<string, FamilyInvitation>();
    mockRepo = {
      findById: (id) => Promise.resolve(invitations.get(id) ?? null),
      findByToken: (token) =>
        Promise.resolve(
          [...invitations.values()].find((invitation) => invitation.token === token) ?? null,
        ),
      create: (input) => {
        const { expiresInDays = 7, ...details } = input;
        const createdAt = Date.now();
        const created: FamilyInvitation = {
          ...details,
          id: `inv-${++invitationIdCounter}`,
          createdAt,
          expiresAt: createdAt + expiresInDays * 86_400_000,
        };
        invitations.set(created.id, created);
        return Promise.resolve(created);
      },
      markUsed: (id) => {
        const invitation = invitations.get(id);
        if (!invitation) return Promise.resolve(false);
        invitation.status = 'used';
        return Promise.resolve(true);
      },
      revoke: (id) => {
        const invitation = invitations.get(id);
        if (!invitation) return Promise.resolve(false);
        invitation.status = 'revoked';
        return Promise.resolve(true);
      },
      expirePastDue: () => {
        let count = 0;
        const now = Date.now();
        for (const invitation of invitations.values()) {
          if (invitation.status === 'active' && invitation.expiresAt < now) {
            invitation.status = 'expired';
            count++;
          }
        }
        return Promise.resolve(count);
      },
    };

    mockFamilyRepo = {
      findById: (id) => {
        if (!id) return Promise.resolve(null);
        const family: Family = {
          id,
          ownerId: 'user-1',
          name: 'Test',
          color: '#E91E8C',
          icon: 'users',
          createdAt: Date.now(),
        };
        return Promise.resolve(family);
      },
      findByOwnerId: () => Promise.resolve([]),
      create: (family) => Promise.resolve({ ...family, id: 'family-1', createdAt: Date.now() }),
      update: () => Promise.resolve(null),
      delete: () => Promise.resolve(false),
      getMembers: () => Promise.resolve([]),
      addMember: (familyId, membership) => {
        const now = Date.now();
        const created: FamilyMembership = {
          ...membership,
          id: 'membership-1',
          familyId,
          createdAt: now,
          joinedAt: now,
        };
        return Promise.resolve(created);
      },
      removeMember: () => Promise.resolve(false),
    };

    service = new FamilyInvitationService(mockRepo, mockFamilyRepo);
  });

  it('should generate an invitation with valid token', async () => {
    const invitation = await service.create('family-1', 'user-1');

    expect(invitation).toBeDefined();
    expect(invitation.familyId).toBe('family-1');
    expect(invitation.createdBy).toBe('user-1');
    expect(invitation.token).toBeDefined();
    expect(invitation.token.length).toBeGreaterThan(10);
    expect(invitation.status).toBe('active');
    expect(invitation.expiresAt).toBeGreaterThan(Date.now());
  });

  it('should validate a valid token', async () => {
    const invitation = await service.create('family-1', 'user-1');
    const result = await service.validate(invitation.token);

    expect(result).not.toBeNull();
    expect(result!.familyId).toBe('family-1');
    expect(result!.invitation.token).toBe(invitation.token);
  });

  it('should reject an invalid token', async () => {
    const result = await service.validate('invalid-token');
    expect(result).toBeNull();
  });

  it('should reject an expired token', async () => {
    const invitation = await service.create('family-1', 'user-1');
    // Manually expire
    const storedInvitation = invitations.get(invitation.id);
    if (storedInvitation) storedInvitation.expiresAt = Date.now() - 1000;

    const result = await service.validate(invitation.token);
    expect(result).toBeNull();
  });

  it('should reject an already-used token', async () => {
    const invitation = await service.create('family-1', 'user-1');
    await service.markUsed(invitation.id);

    const result = await service.validate(invitation.token);
    expect(result).toBeNull();
  });

  it('should mark invitation as used', async () => {
    const invitation = await service.create('family-1', 'user-1');
    const used = await service.markUsed(invitation.id);

    expect(used).toBe(true);
    expect(invitation.status).toBe('used');
  });

  it('should revoke an invitation', async () => {
    const invitation = await service.create('family-1', 'user-1');
    const revoked = await service.revoke(invitation.id);

    expect(revoked).toBe(true);
    expect(invitation.status).toBe('revoked');
  });

  it('should expire past-due invitations', async () => {
    await service.create('family-1', 'user-1');
    await service.create('family-2', 'user-1');

    // Expire one
    const inv1 = Array.from(invitations.values())[0];
    expect(inv1).toBeDefined();
    inv1.expiresAt = Date.now() - 1000;

    const expiredCount = await service.expirePastDue();
    expect(expiredCount).toBeGreaterThanOrEqual(1);
  });
});

describe('QR Code Utilities', () => {
  it('should generate a valid QR payload', () => {
    const createdAt = Date.now();
    const payload = generateQRPayload({
      token: 'FAM-ABCD1234',
      familyId: 'family-1',
      createdAt,
    });

    expect(parseQRPayload(payload)).toEqual({
      type: 'family_invitation',
      token: 'FAM-ABCD1234',
      familyId: 'family-1',
      createdAt,
    });
  });

  it('should parse a valid QR payload', () => {
    const data = JSON.stringify({
      type: 'family_invitation',
      token: 'FAM-TEST',
      familyId: 'f1',
      createdAt: Date.now(),
    });

    const parsed = parseQRPayload(data);
    expect(parsed).not.toBeNull();
    expect(parsed!.token).toBe('FAM-TEST');
  });

  it('should return null for invalid payload', () => {
    expect(parseQRPayload('not-json')).toBeNull();
    expect(parseQRPayload(JSON.stringify({ type: 'invalid' }))).toBeNull();
  });

  it('should extract token from QR payload', () => {
    const data = JSON.stringify({
      type: 'family_invitation',
      token: 'FAM-EXTRACT',
      familyId: 'f1',
      createdAt: Date.now(),
    });

    expect(extractTokenFromQR(data)).toBe('FAM-EXTRACT');
  });

  it('should format token for display', () => {
    expect(formatTokenDisplay('FAM-ABCD1234')).toBe('FAM-ABCD-1234');
    expect(formatTokenDisplay('FAM-TEST')).toBe('FAM-TEST');
  });
});
