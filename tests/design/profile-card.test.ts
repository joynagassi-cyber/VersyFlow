import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(
  join(process.cwd(), 'src/styles/globals.css'),
  'utf8',
);

function block(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  expect(start, `${selector} doit exister`).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf('}', start));
}

describe('carte de profil', () => {
  it('garde la carte compacte, sans débordement', () => {
    const card = block('.pf-card');
    expect(card).toContain('overflow: hidden');
    expect(card).toContain('border-radius');

    const cover = block('.pf-cover');
    expect(cover).toMatch(/height:\s*clamp\(116px,\s*22vw,\s*164px\)/);
    expect(block('.pf-cover-img')).toContain('object-fit: cover');
  });

  it('fait chevaucher le portrait sur la couverture', () => {
    const avatar = block('.pf-avatar');
    expect(avatar).toContain('width: 88px');
    expect(avatar).toContain('height: 88px');
    expect(avatar).toContain('border-radius: 50%');
    expect(block('.pf-main')).toMatch(/margin-top:\s*-\d+px/);
  });

  it('garde une composition mobile dédiée', () => {
    const mobile = css.slice(css.indexOf('@media (max-width: 520px) {'));
    expect(mobile.slice(0, 400)).toContain('.pf-avatar { width: 76px');
    expect(mobile.slice(0, 400)).toContain('.pf-cover { height: 118px');
  });

  it('n’a laissé aucun style de l’ancienne bannière', () => {
    expect(css).not.toContain('.profile-cover {');
    expect(css).not.toContain('.profile-cover-credit');
    expect(css).not.toContain('.settings-profile-card');
  });
});

describe('recadreur', () => {
  it('borne le cadre et le rend visible sur toute image', () => {
    const frame = block('.pf-crop-frame');
    expect(frame).toContain('overflow: hidden');
    expect(frame).toContain('touch-action: none');
    expect(block('.pf-crop-mask')).toContain('inset 0 0 0 1px');
  });

  it('garde l’image positionnée au centre pour que le déplacement soit symétrique', () => {
    const img = block('.pf-crop-frame img');
    expect(img).toContain('position: absolute');
    expect(img).toContain('left: 50%');
    expect(img).toContain('top: 50%');
  });
});
