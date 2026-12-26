// Words that may stay in English on a Hindi or Gujarati page, each with its reason.
//
// The sweep in round9155-visible-english-leaves.test.cjs reports any element on screen whose visible
// text still holds two or more Latin words. Two kinds of English are legitimate there, and nothing
// else: a value a person types or reads literally (a URL, a file's column names, a key name, a unit),
// and a brand. Everything else is a sentence that was never translated, or a line that kept the
// language it was written in.
//
// Add an entry only with a reason that fits one of those two kinds. "It made the test pass" is not a
// reason - if a word here is a sentence, translate it instead.
module.exports = {
  // brand and product names
  YouTube: 'brand',
  Shorts: 'brand',
  TikTok: 'brand',
  TED: 'brand',
  SoundCloud: 'brand',
  Streamable: 'brand',
  Google: 'brand',
  Takeout: 'brand',
  Chrome: 'brand',
  Edge: 'brand',
  Safari: 'brand',
  Butterworth: 'the filter design\'s name, as the audio literature uses it',
  // file formats and literal values a person types or reads back
  srt: 'file extension', vtt: 'file extension', ass: 'file extension', ssa: 'file extension',
  lrc: 'file extension', mp3: 'file format', mp4: 'file format', json: 'file format',
  html: 'file extension', bookmarks: 'file extension', 'watch-history': 'the export file\'s name',
  TSV: 'file format', SRT: 'file format', VTT: 'file format',
  PNG: 'file format', JPG: 'file format', JSON: 'file format', CSV: 'file format',
  Question: 'a column name inside a TSV file the person exports',
  Answer: 'a column name inside a TSV file the person exports',
  Video: 'a column name inside a TSV file the person exports',
  Time: 'a column name inside a TSV file the person exports',
  url: 'part of the ?url= parameter a person types',
  LINK: 'part of the ?url= parameter a person types',
  from: 'part of the ?from= parameter a person types',
  // key names and units
  Enter: 'key name', Shift: 'key name', Ctrl: 'key name', Alt: 'key name', Esc: 'key name',
  Space: 'key name', Tab: 'key name',
  // Round 9156 (w2): the arrow and paging keys, added when the sweep reached the shortcut sheet,
  // where those rows are on screen - the panel's copy of them is inside a closed details at load,
  // so the first sweep never saw them.
  Left: 'key name', Right: 'key name', Up: 'key name', Down: 'key name',
  Page: 'key name', Home: 'key name', End: 'key name',
  MB: 'unit', KB: 'unit', GB: 'unit', MiB: 'unit', dB: 'unit', Hz: 'unit', kHz: 'unit',
  PCM: 'audio format', WAV: 'audio format', RIFF: 'audio format', RGB: 'colour model', HDR: 'video term',
  HD: 'video term', SD: 'video term', '4K': 'video term', OK: 'button word kept as is',
  'Wi-Fi': 'name of the standard',
  // the link hint names the kinds of links in the words the sites themselves use
  Watch: 'names a kind of link, in the words the site uses',
  share: 'names a kind of link, in the words the site uses',
  live: 'names a kind of link, in the words the site uses',
  Music: 'names a kind of link, in the words the site uses',
  Official: 'a title tag the app strips, quoted as it appears',
  Lyrics: 'a title tag the app strips, quoted as it appears',
  Return: 'part of the extension\'s name, Return YouTube Dislike',
  Dislike: 'part of the extension\'s name, Return YouTube Dislike',
};
