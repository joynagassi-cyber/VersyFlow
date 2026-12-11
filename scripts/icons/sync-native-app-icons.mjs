#!/usr/bin/env node
/**
 * Synchronizes & verifies the 33 VersyFlow app icons across native mobile platforms:
 *   1. Android (`android/app/src/main/AndroidManifest.xml` + `res/drawable-nodpi/ic_app_icon_*.png`):
 *      - 33 `<activity-alias>` declarations matching `APP_ICONS[i].androidAlias`
 *      - `.MainActivityDefault` enabled by default (`android:enabled="true"`), 32 alternates `false`
 *      - 256×256 supersampled RGBA launcher PNGs from the 1024×1024 master assets
 *   2. iOS (`ios/App/App/Info.plist` + `ios/App/App/AlternateIcons/*.png`):
 *      - `CFBundleIcons` & `CFBundleIcons~ipad` declaring `CFBundlePrimaryIcon` + 32 `CFBundleAlternateIcons`
 *      - `@2x` (120×120) and `@3x` (180×180) PNG bundles for every `iosIconName`
 *
 * Usage:
 *   node scripts/icons/sync-native-app-icons.mjs           # generate / update
 *   node scripts/icons/sync-native-app-icons.mjs --check   # verify parity without writing
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync, inflateSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const CHECK_ONLY = process.argv.includes('--check');

function parseAppIconsCatalog() {
  const fullSrc = readFileSync(join(root, 'src/theme/app-icons.ts'), 'utf8');
  const src = fullSrc.slice(fullSrc.indexOf('export const APP_ICONS'));
  const entries = [];
  const entryRe =
    /\{\s*id:\s*'([0-9]{2}-[a-z0-9-]+)',[\s\S]*?file:\s*'([^']+)',\s*iosIconName:\s*(null|'[^']+'),\s*androidAlias:\s*'([^']+)',?\s*\}/g;
  for (const m of src.matchAll(entryRe)) {
    entries.push({
      id: m[1],
      file: m[2],
      iosIconName: m[3] === 'null' ? null : m[3].slice(1, -1),
      androidAlias: m[4],
      drawableName: `ic_app_icon_${m[1].replace(/-/g, '_')}`,
    });
  }
  if (entries.length !== 33) {
    throw new Error(
      `Expected 33 APP_ICONS entries in src/theme/app-icons.ts, parsed ${entries.length}`,
    );
  }
  return entries;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crcBuf]);
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePngRgba(buffer) {
  if (buffer.length < 33 || buffer.readUInt32BE(0) !== 0x89504e47) {
    throw new Error('Invalid PNG header');
  }
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  const bitDepth = buffer[24];
  const colorType = buffer[25];
  const interlace = buffer[28];
  if (bitDepth !== 8 || ![2, 6].includes(colorType) || interlace !== 0) {
    throw new Error(
      `Unsupported PNG format bitDepth=${bitDepth} colorType=${colorType} interlace=${interlace}`,
    );
  }
  const channels = colorType === 6 ? 4 : 3;
  const idat = [];
  let offset = 8;
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    if (type === 'IDAT') idat.push(buffer.subarray(offset + 8, offset + 8 + length));
    if (type === 'IEND') break;
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const prev = new Uint8Array(stride);
  const line = new Uint8Array(stride);
  const rgba = new Uint8Array(width * height * 4);
  let pos = 0;

  for (let y = 0; y < height; y += 1) {
    const filter = raw[pos];
    pos += 1;
    for (let i = 0; i < stride; i += 1) {
      const x = raw[pos + i];
      const a = i >= channels ? line[i - channels] : 0;
      const b = prev[i];
      const c = i >= channels ? prev[i - channels] : 0;
      let val = x;
      if (filter === 1) val = (x + a) & 0xff;
      else if (filter === 2) val = (x + b) & 0xff;
      else if (filter === 3) val = (x + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) val = (x + paethPredictor(a, b, c)) & 0xff;
      line[i] = val;
    }
    pos += stride;
    prev.set(line);
    for (let x = 0; x < width; x += 1) {
      const dst = (y * width + x) * 4;
      const srcIdx = x * channels;
      rgba[dst] = line[srcIdx];
      rgba[dst + 1] = line[srcIdx + 1];
      rgba[dst + 2] = line[srcIdx + 2];
      rgba[dst + 3] = channels === 4 ? line[srcIdx + 3] : 255;
    }
  }
  return { width, height, rgba };
}

function resizeAreaAverage(decoded, targetSize) {
  const { width, height, rgba } = decoded;
  const out = new Uint8Array(targetSize * targetSize * 4);
  const scaleX = width / targetSize;
  const scaleY = height / targetSize;

  for (let ty = 0; ty < targetSize; ty += 1) {
    const y0 = Math.floor(ty * scaleY);
    const y1 = Math.min(height, Math.ceil((ty + 1) * scaleY));
    for (let tx = 0; tx < targetSize; tx += 1) {
      const x0 = Math.floor(tx * scaleX);
      const x1 = Math.min(width, Math.ceil((tx + 1) * scaleX));
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let count = 0;
      for (let sy = y0; sy < y1; sy += 1) {
        for (let sx = x0; sx < x1; sx += 1) {
          const idx = (sy * width + sx) * 4;
          r += rgba[idx];
          g += rgba[idx + 1];
          b += rgba[idx + 2];
          a += rgba[idx + 3];
          count += 1;
        }
      }
      const dst = (ty * targetSize + tx) * 4;
      out[dst] = Math.round(r / count);
      out[dst + 1] = Math.round(g / count);
      out[dst + 2] = Math.round(b / count);
      out[dst + 3] = Math.round(a / count);
    }
  }
  return out;
}

function encodePngRgba(size, rgba) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  for (let y = 0; y < size; y += 1) {
    const rowOffset = y * (1 + size * 4);
    raw[rowOffset] = 0; // filter None
    const srcOffset = y * size * 4;
    for (let i = 0; i < size * 4; i += 1) {
      raw[rowOffset + 1 + i] = rgba[srcOffset + i];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 6 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function buildAndroidManifest(entries) {
  const aliasXml = entries
    .map((entry, idx) => {
      const enabled = idx === 0 ? 'true' : 'false';
      return [
        `    <activity-alias`,
        `      android:name="${entry.androidAlias}"`,
        `      android:enabled="${enabled}"`,
        `      android:exported="true"`,
        `      android:icon="@drawable/${entry.drawableName}"`,
        `      android:roundIcon="@drawable/${entry.drawableName}"`,
        `      android:label="@string/app_name"`,
        `      android:targetActivity=".MainActivity">`,
        `      <intent-filter>`,
        `        <action android:name="android.intent.action.MAIN"/>`,
        `        <category android:name="android.intent.category.LAUNCHER"/>`,
        `      </intent-filter>`,
        `    </activity-alias>`,
      ].join('\n');
    })
    .join('\n');

  return `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
  <uses-permission android:name="android.permission.INTERNET"/>
  <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE"/>
  <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW"/>
  <uses-permission android:name="android.permission.VIBRATE"/>
  <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE"/>
  <queries>
    <intent>
      <action android:name="android.intent.action.VIEW"/>
      <category android:name="android.intent.category.BROWSABLE"/>
      <data android:scheme="https"/>
    </intent>
  </queries>
  <application android:name=".MainApplication" android:label="@string/app_name" android:icon="@drawable/ic_app_icon_01_rose_origine" android:roundIcon="@drawable/ic_app_icon_01_rose_origine" android:allowBackup="true" android:theme="@style/AppTheme" android:supportsRtl="true">
    <activity android:name=".MainActivity" android:configChanges="keyboard|keyboardHidden|orientation|screenSize|screenLayout|uiMode" android:launchMode="singleTask" android:windowSoftInputMode="adjustResize" android:theme="@style/Theme.App.SplashScreen" android:exported="true" android:screenOrientation="portrait">
      <intent-filter>
        <action android:name="android.intent.action.VIEW"/>
        <category android:name="android.intent.category.DEFAULT"/>
        <category android:name="android.intent.category.BROWSABLE"/>
        <data android:scheme="com.versyflow.app"/>
      </intent-filter>
    </activity>
${aliasXml}
  </application>
</manifest>
`;
}

function buildIosInfoPlist(entries) {
  const alternates = entries
    .filter((entry) => entry.iosIconName != null)
    .map(
      (entry) => `      <key>${entry.iosIconName}</key>
      <dict>
        <key>CFBundleIconFiles</key>
        <array>
          <string>AlternateIcons/${entry.iosIconName}</string>
        </array>
        <key>UIPrerenderedIcon</key>
        <false/>
      </dict>`,
    )
    .join('\n');

  const iconsDict = `    <key>CFBundlePrimaryIcon</key>
    <dict>
      <key>CFBundleIconFiles</key>
      <array>
        <string>AlternateIcons/AppIconPrimary</string>
      </array>
      <key>UIPrerenderedIcon</key>
      <false/>
    </dict>
    <key>CFBundleAlternateIcons</key>
    <dict>
${alternates}
    </dict>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>fr</string>
  <key>CFBundleDisplayName</key>
  <string>VersyFlow</string>
  <key>CFBundleExecutable</key>
  <string>$(EXECUTABLE_NAME)</string>
  <key>CFBundleIdentifier</key>
  <string>com.versyflow.app</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>$(PRODUCT_NAME)</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>0.1.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSRequiresIPhoneOS</key>
  <true/>
  <key>UIViewControllerBasedStatusBarAppearance</key>
  <true/>
  <key>CFBundleIcons</key>
  <dict>
${iconsDict}
  </dict>
  <key>CFBundleIcons~ipad</key>
  <dict>
${iconsDict}
  </dict>
</dict>
</plist>
`;
}

const entries = parseAppIconsCatalog();
const androidDrawableDir = join(root, 'android/app/src/main/res/drawable-nodpi');
const androidManifestPath = join(root, 'android/app/src/main/AndroidManifest.xml');
const iosAltDir = join(root, 'ios/App/App/AlternateIcons');
const iosInfoPlistPath = join(root, 'ios/App/App/Info.plist');

const expectedManifest = buildAndroidManifest(entries);
const expectedPlist = buildIosInfoPlist(entries);

if (CHECK_ONLY) {
  const issues = [];
  if (
    !existsSync(androidManifestPath) ||
    readFileSync(androidManifestPath, 'utf8') !== expectedManifest
  ) {
    issues.push('android/app/src/main/AndroidManifest.xml is out of sync with APP_ICONS');
  }
  if (!existsSync(iosInfoPlistPath) || readFileSync(iosInfoPlistPath, 'utf8') !== expectedPlist) {
    issues.push('ios/App/App/Info.plist is out of sync with APP_ICONS');
  }
  for (const entry of entries) {
    const androidPng = join(androidDrawableDir, `${entry.drawableName}.png`);
    if (!existsSync(androidPng)) issues.push(`Missing Android launcher drawable: ${androidPng}`);
    const iosBase = entry.iosIconName ?? 'AppIconPrimary';
    for (const suffix of ['@2x.png', '@3x.png']) {
      const p = join(iosAltDir, `${iosBase}${suffix}`);
      if (!existsSync(p)) issues.push(`Missing iOS alternate icon asset: ${p}`);
    }
  }
  if (issues.length > 0) {
    console.error(issues.join('\n'));
    process.exit(1);
  }
  console.log(
    `icons:check OK — 33 Android <activity-alias> + drawables and 33 iOS bundle icons verified.`,
  );
  process.exit(0);
}

mkdirSync(androidDrawableDir, { recursive: true });
mkdirSync(iosAltDir, { recursive: true });

writeFileSync(androidManifestPath, expectedManifest, 'utf8');
writeFileSync(iosInfoPlistPath, expectedPlist, 'utf8');

for (const entry of entries) {
  const masterBuf = readFileSync(join(root, 'public/icons/app-icons', entry.file));
  const decoded = decodePngRgba(masterBuf);

  // Android 256×256 launcher icon
  const androidRgba = resizeAreaAverage(decoded, 256);
  writeFileSync(
    join(androidDrawableDir, `${entry.drawableName}.png`),
    encodePngRgba(256, androidRgba),
  );

  // iOS @2x (120×120) and @3x (180×180) home-screen icons
  const iosBase = entry.iosIconName ?? 'AppIconPrimary';
  writeFileSync(
    join(iosAltDir, `${iosBase}@2x.png`),
    encodePngRgba(120, resizeAreaAverage(decoded, 120)),
  );
  writeFileSync(
    join(iosAltDir, `${iosBase}@3x.png`),
    encodePngRgba(180, resizeAreaAverage(decoded, 180)),
  );
}

console.log(
  `Synchronized 33 Android launcher icons & <activity-alias> entries + 33 iOS CFBundleIcons bundles.`,
);
