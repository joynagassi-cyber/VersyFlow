/**
 * One-shot patch: insert the three cropper labels (`profile.zoom`,
 * `profile.zoomIn`, `profile.zoomOut`) into every non-gold locale.
 *
 * Ce sont les seules clés neuves du recadrage : le reste réutilise des clés
 * déjà livrées (`common.confirm`, `profile.changePhoto`,
 * `settingsPolish.editCover`). Les valeurs restent dans l'écriture de chaque
 * langue et ne recopient jamais l'anglais, comme l'exige l'audit de résidus.
 *
 * Run: node scripts/i18n/patch-profile-zoom-keys.mjs
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'i18n', 'locales');

/** [niveau de zoom, agrandir, réduire] */
const TR = {
  am: ['የማጉላት ደረጃ', 'አጉላ', 'አሳንስ'],
  ar: ['مستوى التكبير', 'تكبير الصورة', 'تصغير الصورة'],
  bn: ['জুমের মাত্রা', 'বড় করুন', 'ছোট করুন'],
  de: ['Zoomstufe', 'Vergrößern', 'Verkleinern'],
  dz: ['ཇུམ་གྱི་ཚད', 'ཆེ་རུ་གཏོང་', 'ཆུང་དུ་གཏོང་'],
  es: ['Nivel de acercamiento', 'Acercar', 'Alejar'],
  fa: ['سطح بزرگنمایی', 'بزرگنمایی', 'کوچکنمایی'],
  fil: ['Antas ng paglapit', 'Palakihin', 'Paliitin'],
  ha: ['Matsayin ƙarawa', 'Ƙara girma', 'Rage girma'],
  he: ['מידת התקריב', 'הגדלת התמונה', 'הקטנת התמונה'],
  hi: ['ज़ूम स्तर', 'बड़ा करें', 'छोटा करें'],
  id: ['Tingkat perbesaran', 'Perbesar', 'Perkecil'],
  ig: ['Ọkwa imekwu', 'Mee ka ọ buo', 'Mee ka ọ dị nta'],
  it: ['Livello di ingrandimento', 'Ingrandisci', 'Riduci'],
  ja: ['ズーム倍率', '拡大する', '縮小する'],
  km: ['កម្រិតពង្រីក', 'ពង្រីក', 'បង្រួម'],
  ko: ['확대 비율', '확대하기', '축소하기'],
  ku: ['Asta mezinkirinê', 'Mezin bike', 'Biçûk bike'],
  lo: ['ລະດັບຂະຫຍາຍ', 'ຂະຫຍາຍ', 'ຫຍໍ້'],
  ml: ['സൂം നില', 'വലുതാക്കുക', 'ചെറുതാക്കുക'],
  ms: ['Tahap pembesaran', 'Besarkan', 'Kecilkan'],
  my: ['ချဲ့အရွယ်', 'ချဲ့ရန်', 'ချုံ့ရန်'],
  ne: ['जुम स्तर', 'ठूलो बनाउनुहोस्', 'सानो बनाउनुहोस्'],
  nl: ['Zoomniveau', 'Inzoomen', 'Uitzoomen'],
  pl: ['Poziom powiększenia', 'Powiększ', 'Pomniejsz'],
  ps: ['د زوم کچه', 'لوی کړه', 'کوچنی کړه'],
  pt: ['Nível de ampliação', 'Ampliar', 'Reduzir'],
  ru: ['Масштаб', 'Увеличить', 'Уменьшить'],
  sd: ['زوم جي سطح', 'وڏو ڪريو', 'ننڍو ڪريو'],
  si: ['විශාලන මට්ටම', 'විශාල කරන්න', 'කුඩා කරන්න'],
  so: ['Heerka weynaynta', 'Weynay', 'Yaree'],
  st: ['Boemo ba ho atolosa', 'Atolosa', 'Fokotsa'],
  sw: ['Kiwango cha kukuza', 'Kuza', 'Punguza'],
  ta: ['பெரிதாக்கல் அளவு', 'பெரிதாக்கு', 'சிறிதாக்கு'],
  te: ['జూమ్ స్థాయి', 'పెద్దగా చేయండి', 'చిన్నగా చేయండి'],
  th: ['ระดับการขยาย', 'ขยายภาพ', 'ย่อภาพ'],
  tr: ['Yakınlaştırma düzeyi', 'Yakınlaştır', 'Uzaklaştır'],
  tw: ['Zoom nhyɛsoɔ', 'Mia kɔ anim', 'Mia kɔ akyi'],
  ur: ['زوم کی سطح', 'بڑا کریں', 'چھوٹا کریں'],
  vi: ['Mức thu phóng', 'Phóng to', 'Thu nhỏ'],
  yo: ['Ìpele ìmútóbi', 'Mú tóbi', 'Mú kéré'],
  zh: ['缩放比例', '放大图像', '缩小图像'],
  'zh-Hant': ['縮放比例', '放大圖像', '縮小圖像'],
};

const GOLD = new Set(['fr', 'en']);
const lines = (v) => [
  `    zoom: '${v[0]}',`,
  `    zoomIn: '${v[1]}',`,
  `    zoomOut: '${v[2]}',`,
].join('\n');

let patched = 0;
const skipped = [];
for (const file of readdirSync(DIR)) {
  if (!file.endsWith('.ts')) continue;
  const code = file.replace(/\.ts$/, '');
  if (GOLD.has(code)) continue;
  const path = join(DIR, file);
  let source = readFileSync(path, 'utf8');
  if (/^\s+zoomIn:\s/m.test(source)) continue;
  const ns = source.indexOf('\n  profile: {');
  if (ns < 0) {
    skipped.push(`${code} (pas de namespace profile)`);
    continue;
  }
  const insertAt = source.indexOf('\n    setName:', ns);
  if (insertAt < 0) {
    skipped.push(`${code} (pas de clé setName)`);
    continue;
  }
  const eol = source.indexOf('\n', insertAt + 1);
  const value = TR[code];
  if (!value) {
    skipped.push(`${code} (aucune traduction)`);
    continue;
  }
  source = `${source.slice(0, eol + 1)}${lines(value)}\n${source.slice(eol + 1)}`;
  writeFileSync(path, source);
  patched += 1;
}
console.log(`locales complétées : ${patched}`);
if (skipped.length) console.log(`à revoir : ${skipped.join(' · ')}`);
