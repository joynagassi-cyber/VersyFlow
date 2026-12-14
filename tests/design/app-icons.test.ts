import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { render, act } from '@testing-library/react';
import { Capacitor } from '@capacitor/core';
import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  APP_ICONS,
  APP_ICON_FAMILIES,
  DEFAULT_APP_ICON_ID,
  applyAppIcon,
  findAppIcon,
  getAppIconUrl,
} from '@/theme/app-icons';
import { AppIcon } from '@/components/brand/AppIcon';
import { useAppearanceStore } from '@/store/appearance-store';

const root = process.cwd();

afterEach(() => {
  vi.restoreAllMocks();
  delete (globalThis as Record<string, unknown>).Capacitor;
  act(() => {
    useAppearanceStore.setState({ appIconId: DEFAULT_APP_ICON_ID });
  });
});

describe("catalogue d'icônes d'application (33 variantes) — mobile, navigateur et bureau", () => {
  it('déclare 33 icônes uniques réparties en 8 collections thématiques', () => {
    expect(APP_ICONS).toHaveLength(33);
    expect(APP_ICON_FAMILIES).toHaveLength(8);
    expect(new Set(APP_ICONS.map((i) => i.id)).size).toBe(33);
    expect(new Set(APP_ICONS.map((i) => i.androidAlias)).size).toBe(33);
    expect(new Set(APP_ICONS.filter((i) => i.iosIconName).map((i) => i.iosIconName)).size).toBe(32);

    expect(APP_ICONS.filter((i) => i.family === 'engraved')).toHaveLength(5);
    expect(APP_ICONS.filter((i) => i.family === 'atelier')).toHaveLength(4);
    for (const family of APP_ICON_FAMILIES) {
      const count = APP_ICONS.filter((icon) => icon.family === family.id).length;
      expect(count).toBeGreaterThanOrEqual(4);
    }
  });

  it('associe chaque entrée à un fichier PNG 1024×1024 existant sur disque', () => {
    for (const entry of APP_ICONS) {
      const fullPath = join(root, 'public', 'icons', 'app-icons', entry.file);
      expect(existsSync(fullPath)).toBe(true);
      const buf = readFileSync(fullPath);
      expect(buf.subarray(0, 4).toString('hex')).toBe('89504e47');
      expect(buf.readUInt32BE(16)).toBe(1024);
      expect(buf.readUInt32BE(20)).toBe(1024);
    }
  });

  it("distingue l'icône gratuite par défaut, les 4 saisonnières offertes et les 28 éditions Collection", () => {
    expect(findAppIcon(DEFAULT_APP_ICON_ID).tier).toBe('free');
    expect(APP_ICONS.filter((i) => i.tier === 'free')).toHaveLength(1);
    expect(APP_ICONS.filter((i) => i.tier === 'seasonal')).toHaveLength(4);
    expect(APP_ICONS.filter((i) => i.tier === 'premium')).toHaveLength(28);
  });

  it('met à jour dynamiquement le favicon, apple-touch-icon et le manifeste PWA sur le web et le bureau', async () => {
    document.head.innerHTML = [
      '<link rel="icon" href="/icons/app-icons/01-rose-origine.png" />',
      '<link rel="apple-touch-icon" href="/icons/app-icons/01-rose-origine.png" />',
      '<link rel="manifest" href="/manifest.webmanifest" />',
    ].join('');

    await applyAppIcon('25-grave-bible');

    const iconLink = document.querySelector<HTMLLinkElement>("link[rel='icon']");
    const touchLink = document.querySelector<HTMLLinkElement>("link[rel='apple-touch-icon']");
    const manifestLink = document.querySelector<HTMLLinkElement>("link[rel='manifest']");

    expect(iconLink?.getAttribute('href')).toBe(getAppIconUrl('25-grave-bible'));
    expect(touchLink?.getAttribute('href')).toBe(getAppIconUrl('25-grave-bible'));
    expect(document.documentElement.dataset.appIcon).toBe('25-grave-bible');
    expect(manifestLink?.getAttribute('href')).toContain('data:application/manifest+json');
    const decodedManifest = JSON.parse(
      decodeURIComponent(manifestLink!.getAttribute('href')!.split(',')[1]),
    );
    expect(decodedManifest.icons[0].src).toContain('/icons/app-icons/25-grave-bible.png');

    await applyAppIcon(DEFAULT_APP_ICON_ID);
    expect(manifestLink?.getAttribute('href')).toBe('/manifest.webmanifest');
  });

  it('pilote le pont natif Capacitor sur iOS (setAlternateIconName) et Android (<activity-alias>)', async () => {
    const change = vi.fn().mockResolvedValue(undefined);
    const reset = vi.fn().mockResolvedValue(undefined);
    (globalThis as Record<string, unknown>).Capacitor = {
      Plugins: { AppIcon: { change, reset } },
    };

    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);

    // iOS alternate icon + reset to primary
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('ios');
    await applyAppIcon('25-grave-bible');
    expect(change).toHaveBeenCalledWith({
      name: 'AppIconGraveBible',
      suppressNotification: false,
    });
    await applyAppIcon(DEFAULT_APP_ICON_ID);
    expect(reset).toHaveBeenCalledWith({ suppressNotification: false });

    // Android <activity-alias> swap + disable remaining 32 aliases
    change.mockClear();
    reset.mockClear();
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('android');
    await applyAppIcon('25-grave-bible');
    expect(change).toHaveBeenCalledTimes(1);
    const androidArg = change.mock.calls[0][0];
    expect(androidArg.name).toBe('.MainActivityGraveBible');
    expect(androidArg.disable).toHaveLength(32);
    expect(androidArg.disable).not.toContain('.MainActivityGraveBible');
  });

  it('vérifie les artefacts natifs mobiles réels (AndroidManifest <activity-alias>, AppIconPlugin.kt, iOS Info.plist & AppIconPlugin.swift)', () => {
    const androidManifest = readFileSync(
      join(root, 'android/app/src/main/AndroidManifest.xml'),
      'utf8',
    );
    const mainActivity = readFileSync(
      join(root, 'android/app/src/main/java/com/versyflow/app/MainActivity.kt'),
      'utf8',
    );
    const androidPlugin = readFileSync(
      join(root, 'android/app/src/main/java/com/versyflow/app/AppIconPlugin.kt'),
      'utf8',
    );
    const iosPlist = readFileSync(join(root, 'ios/App/App/Info.plist'), 'utf8');
    const iosPlugin = readFileSync(join(root, 'ios/App/App/AppIconPlugin.swift'), 'utf8');

    expect(mainActivity).toContain('registerPlugin(AppIconPlugin::class.java)');
    expect(androidPlugin).toContain('@CapacitorPlugin(name = "AppIcon")');
    expect(androidPlugin).toContain('setComponentEnabledSetting');
    expect(iosPlugin).toContain('jsName = "AppIcon"');
    expect(iosPlugin).toContain('setAlternateIconName');
    expect(iosPlist).toContain('<key>CFBundleAlternateIcons</key>');
    expect(iosPlist).toContain('<key>CFBundleIcons~ipad</key>');

    for (const entry of APP_ICONS) {
      expect(androidManifest).toContain(`android:name="${entry.androidAlias}"`);
      const drawableName = `ic_app_icon_${entry.id.replace(/-/g, '_')}`;
      const drawablePath = join(
        root,
        'android/app/src/main/res/drawable-nodpi',
        `${drawableName}.png`,
      );
      expect(existsSync(drawablePath)).toBe(true);
      const drawableBuf = readFileSync(drawablePath);
      expect(drawableBuf.readUInt32BE(16)).toBe(256);

      if (entry.iosIconName) {
        expect(iosPlist).toContain(`<key>${entry.iosIconName}</key>`);
        expect(
          existsSync(join(root, 'ios/App/App/AlternateIcons', `${entry.iosIconName}@3x.png`)),
        ).toBe(true);
      }
    }
  });

  it("met à jour en direct la marque de l'application (<AppIcon />) dans les coquilles bureau et mobile", () => {
    for (const shellPath of [
      'src/components/navigation/DesktopRail.tsx',
      'src/shells/MobileShell.tsx',
      'src/components/navigation/HamburgerMenu.tsx',
      'src/components/onboarding/OnboardingShell.tsx',
      'src/components/onboarding/WelcomeStory.tsx',
      'app/settings/about.tsx',
      'app/splash.tsx',
    ]) {
      expect(readFileSync(join(root, shellPath), 'utf8'), shellPath).toContain('<AppIcon');
    }

    const { container } = render(
      createElement(AppIcon, { size: 30, rounded: true, alt: 'VersyFlow' }),
    );
    const img = container.querySelector('img')!;
    expect(img.getAttribute('src')).toBe('/icons/app-icons/01-rose-origine.png');

    act(() => {
      useAppearanceStore.getState().setAppIconId('12-vitrail-cathedrale');
    });
    expect(img.getAttribute('src')).toBe('/icons/app-icons/12-vitrail-cathedrale.png');
    expect(img.getAttribute('data-brand-app-icon')).toBe('12-vitrail-cathedrale');
  });
});
