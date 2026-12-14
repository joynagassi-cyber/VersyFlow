import { describe, expect, it } from 'vitest';
import { labelFor } from '@/shells/DesktopHeader';

describe('DesktopHeader settings labels', () => {
  it('shows the destination title on settings subpages instead of the hub title', () => {
    expect(labelFor('/settings')).toMatchObject({ key: 'settings.allSettings' });
    expect(labelFor('/settings/data')).toMatchObject({ key: 'settings.activitiesSection' });
    expect(labelFor('/settings/backup')).toMatchObject({ key: 'settings.backup' });
    expect(labelFor('/settings/theme-picker')).toMatchObject({ key: 'settings.themeImage' });
  });

  it('matches nested paths and normalizes a trailing slash', () => {
    expect(labelFor('/settings/backup/export')).toMatchObject({ key: 'settings.backup' });
    expect(labelFor('/settings/data/')).toMatchObject({ key: 'settings.activitiesSection' });
  });
});
