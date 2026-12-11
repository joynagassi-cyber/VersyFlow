#!/usr/bin/env node
// Source data: Unicode CLDR, not hand-written approximations of locale formats.
const fs = require('node:fs'),
  vm = require('node:vm'),
  ts = require('typescript');
const exportsObject = {};
vm.runInNewContext(
  ts.transpileModule(fs.readFileSync('src/domains/i18n/config.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText,
  { exports: exportsObject },
);
const result = {};
for (const { code } of exportsObject.SUPPORTED_LANGUAGES) {
  const sourceLocale = code === 'tw' ? 'ak' : code;
  const calendar = JSON.parse(
    fs.readFileSync(`node_modules/cldr-dates-full/main/${sourceLocale}/ca-gregorian.json`, 'utf8'),
  ).main[sourceLocale].dates.calendars.gregorian;
  const formats = calendar.dateTimeFormats.availableFormats;
  const numbers = JSON.parse(
    fs.readFileSync(`node_modules/cldr-numbers-full/main/${sourceLocale}/numbers.json`, 'utf8'),
  ).main[sourceLocale].numbers;
  const numberingSystem = numbers.defaultNumberingSystem;
  const symbols = numbers[`symbols-numberSystem-${numberingSystem}`];
  const decimalPattern = numbers[`decimalFormats-numberSystem-${numberingSystem}`].standard;
  const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  result[code] = {
    sourceLocale,
    numberingSystem,
    grouping: decimalPattern.split('.')[0],
    group: symbols.group,
    minimumGroupingDigits: Number(numbers.minimumGroupingDigits ?? 1),
    minus: symbols.minusSign,
    months: Array.from(
      { length: 12 },
      (_, index) => calendar.months.format.wide[String(index + 1)],
    ),
    weekdays: days.map((day) => calendar.days.format.wide[day]),
    narrow: days.map((day) => calendar.days.format.narrow[day]),
    monthYear: formats.yMMMM,
    dayMonth: formats.MMMMd,
    dayMonthWeekday: formats.MMMMEEEEd ?? formats.MMMEd,
    numeric: formats.yMd,
  };
}
const output = JSON.stringify(result, null, 2) + '\n';
const file = 'src/i18n/calendar-data.json';
if (process.argv.includes('--check')) {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== output)
    throw Error('Calendar data stale. Run node scripts/i18n/build-calendar-data.cjs');
} else {
  fs.writeFileSync(file, output);
  fs.mkdirSync('public/locale-licenses', { recursive: true });
  fs.copyFileSync(
    'node_modules/cldr-dates-full/LICENSE',
    'public/locale-licenses/UNICODE-CLDR.txt',
  );
}
