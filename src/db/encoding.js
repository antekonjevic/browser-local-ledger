// Strict: a byte sequence that is not valid UTF-8 throws instead of becoming U+FFFD, so a file in
// another encoding is rejected rather than imported with its accented letters replaced by "�".
// A leading UTF-8 byte-order mark is dropped.
const decoder = new TextDecoder('utf-8', { fatal: true });

const NOT_UTF8 = {
  csv:
    'The file is not UTF-8 text, so some characters cannot be read. ' +
    'In Excel, save it with File > Save As > "CSV UTF-8 (Comma delimited)" and import that file.',
  json: 'Selected file is not UTF-8 text.',
};

export function decodeImportFile(bytes, format) {
  let text = null;
  try {
    text = decoder.decode(bytes);
  } catch {
    // Not valid UTF-8.
  }
  // A text file never contains NUL. UTF-16 without a byte-order mark is valid UTF-8 byte by byte,
  // with a NUL beside every ASCII character.
  if (text === null || text.includes('\0')) {
    throw new Error(NOT_UTF8[format] ?? NOT_UTF8.json);
  }
  return text;
}
