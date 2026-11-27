const kanaRows = [
  ['あいうえお', 'a i u e o'],
  ['かきくけこ', 'ka ki ku ke ko'],
  ['がぎぐげご', 'ga gi gu ge go'],
  ['さしすせそ', 'sa shi su se so'],
  ['ざじずぜぞ', 'za ji zu ze zo'],
  ['たちつてと', 'ta chi tsu te to'],
  ['だぢづでど', 'da ji zu de do'],
  ['なにぬねの', 'na ni nu ne no'],
  ['はひふへほ', 'ha hi fu he ho'],
  ['ばびぶべぼ', 'ba bi bu be bo'],
  ['ぱぴぷぺぽ', 'pa pi pu pe po'],
  ['まみむめも', 'ma mi mu me mo'],
  ['やゆよ', 'ya yu yo'],
  ['らりるれろ', 'ra ri ru re ro'],
  ['わゐゑをんゔ', 'wa i e o n vu'],
];

const syllables = new Map<string, string>();
for (const [kana, latin] of kanaRows) {
  latin.split(' ').forEach((sound, index) => syllables.set(kana[index], sound));
}
for (const [kana, prefix] of Object.entries({
  き: 'ky', ぎ: 'gy', し: 'sh', じ: 'j', ち: 'ch', ぢ: 'j',
  に: 'ny', ひ: 'hy', び: 'by', ぴ: 'py', み: 'my', り: 'ry',
})) {
  ['ゃ', 'ゅ', 'ょ'].forEach((suffix, index) => syllables.set(kana + suffix, prefix + 'auo'[index]));
}
for (const [kana, latin] of Object.entries({
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o', ゃ: 'ya', ゅ: 'yu', ょ: 'yo',
  しぇ: 'she', じぇ: 'je', ちぇ: 'che', てぃ: 'ti', でぃ: 'di', とぅ: 'tu', どぅ: 'du',
  つぁ: 'tsa', つぃ: 'tsi', つぇ: 'tse', つぉ: 'tso', いぇ: 'ye',
  うぃ: 'wi', うぇ: 'we', うぉ: 'wo', ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo',
  ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo', ふゅ: 'fyu', ゔゅ: 'vyu',
})) syllables.set(kana, latin);

export function normalizeRomaji(value: string) {
  return value.normalize('NFKC').trim().toLowerCase()
    .replace(/[āâ]/g, 'aa').replace(/[īî]/g, 'ii').replace(/[ūû]/g, 'uu')
    .replace(/[ēê]/g, 'ee').replace(/[ōô]/g, 'oo')
    .replace(/[\s'’\-]/g, '');
}

export function foldRomajiVowels(value: string) {
  return value.replace(/ou|oo/g, 'o').replace(/([aiue])\1/g, '$1');
}

export function readingToRomaji(reading: string) {
  const kana = reading.normalize('NFKC')
    .replace(/[ァ-ヶ]/g, char => String.fromCharCode(char.charCodeAt(0) - 0x60))
    .replace(/[.・\s*\-~]/g, '');
  if (/^[a-zāīūēōâîûêô'’]+$/i.test(kana)) return normalizeRomaji(kana);

  let result = '';
  let doubled = false;
  for (let index = 0; index < kana.length; index++) {
    const char = kana[index];
    if (char === 'っ') {
      doubled = true;
      continue;
    }
    if (char === 'ー') {
      result += result.match(/[aiueo]$/)?.[0] ?? '';
      continue;
    }

    const pair = syllables.get(kana.slice(index, index + 2));
    const sound = pair ?? syllables.get(char);
    if (!sound) return '';
    if (pair && index + 1 < kana.length) index++;
    if (doubled) result += sound.startsWith('ch') ? 't' : sound[0];
    result += sound;
    doubled = false;
  }
  return result;
}
