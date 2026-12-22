/* Homepage file finder: "drop a file, see the tools that work with it".
   The file's type is read from its name, MIME type and first 16 bytes. Clicking a tool
   hands the file to that tool (see FileHandoff in common.js), on this device only;
   nothing is uploaded.

   Every tool listed for a kind must take the files of that kind in its own file input
   (or, where a fill selector is given, a textarea). tests check this for every tool. */
(function () {
  'use strict';

  // [slug, label, what it does with this file, optional textarea selector for tools without a file input]
  var T = {
    pdf: [
      ['pdf-compressor', 'PDF Compressor', 'make it smaller'],
      ['pdf-merger', 'PDF Merger', 'join with other PDFs'],
      ['pdf-splitter', 'PDF Splitter', 'extract pages'],
      ['sign-pdf', 'Sign PDF', 'add your signature'],
      ['unlock-pdf', 'Unlock PDF', 'remove a password you know'],
      ['protect-pdf', 'Protect PDF', 'add a password'],
      ['pdf-organize', 'Organize PDF', 'reorder, rotate, delete pages'],
      ['pdf-to-image', 'PDF to Image', 'save pages as JPG/PNG'],
      ['pdf-to-text', 'PDF to Text', 'copy out the text'],
      ['pdf-page-numbers', 'Page Numbers', 'number the pages'],
      ['pdf-editor', 'PDF Editor', 'write, draw, highlight'],
      ['id-card-print', 'Aadhaar / PAN Print', 'print an ID card at real size'],
      ['pdf-grayscale', 'Grayscale PDF', 'black & white for printing'],
      ['ocr', 'OCR', 'read text from a scanned PDF']
    ],
    image: [
      ['image-compressor', 'Image Compressor', 'reduce KB for forms'],
      ['image-resizer', 'Image Resizer', 'exact pixel size, SSC/UPSC presets'],
      ['passport-photo-sheet', 'Passport Photo Sheet', 'print 35×45 mm photos'],
      ['crop-image', 'Crop Image', 'cut to a shape or size'],
      ['image-to-pdf', 'Image to PDF', 'turn photos into a PDF'],
      ['image-converter', 'Image Converter', 'JPG, PNG, WebP'],
      ['background-remover', 'Background Remover', 'transparent background'],
      ['background-changer', 'Background Changer', 'white or any colour'],
      ['id-card-print', 'Aadhaar / PAN Print', 'both sides on one A4'],
      ['date-on-photo', 'Date on Photo', 'name and date strip'],
      ['exif-remover', 'EXIF Remover', 'strip location data'],
      ['ocr', 'OCR', 'copy text from the picture'],
      ['rotate-image', 'Rotate & Flip', 'straighten it'],
      ['watermark', 'Watermark', 'add your name or logo']
    ],
    heic: [
      ['image-converter', 'Image Converter', 'HEIC to JPG'],
      ['crop-image', 'Crop Image', 'crop an iPhone photo'],
      ['rotate-image', 'Rotate & Flip', 'straighten it'],
      ['blur-face', 'Blur Face', 'hide faces and details']
    ],
    svg: [
      ['svg-to-png', 'SVG to PNG', 'any size, transparent'],
      ['favicon-generator', 'Favicon Generator', 'site icons']
    ],
    docx: [
      ['word-to-pdf', 'Word to PDF', 'convert, edit and sign']
    ],
    xlsx: [
      ['excel-to-pdf', 'Excel to PDF', 'print-ready PDF'],
      ['excel-csv', 'Excel ↔ CSV', 'convert sheets']
    ],
    csv: [
      ['excel-to-pdf', 'Excel to PDF', 'print-ready PDF'],
      ['json-csv', 'JSON ↔ CSV', 'CSV to JSON']
    ],
    json: [
      ['json-formatter', 'JSON Formatter', 'format and validate'],
      ['json-csv', 'JSON ↔ CSV', 'JSON to a table'],
      ['xml-yaml-formatter', 'XML / YAML Formatter', 'convert JSON to YAML']
    ],
    xml: [
      ['xml-yaml-formatter', 'XML / YAML Formatter', 'format and convert']
    ],
    code: [
      ['css-js-minifier', 'CSS / JS Minifier', 'minify or beautify'],
      ['hash-generator', 'Hash Generator', 'checksum']
    ],
    txt: [
      ['word-counter', 'Word Counter', 'count words', '#txt'],
      ['kruti-dev-to-unicode', 'Kruti Dev ↔ Unicode', 'convert Hindi font text'],
      ['text-to-speech', 'Text to Speech', 'listen to it'],
      ['diff-checker', 'Diff Checker', 'compare with another file']
    ],
    text: [
      ['word-counter', 'Word Counter', 'count words', '#txt'],
      ['base64', 'Base64', 'encode or decode'],
      ['hash-generator', 'Hash Generator', 'checksum']
    ],
    audio: [
      ['audio-trimmer', 'Audio Trimmer', 'cut MP3/WAV']
    ],
    video: [
      ['video-to-gif', 'Video to GIF', 'make a GIF']
    ],
    any: [
      ['hash-generator', 'Hash Generator', 'MD5 / SHA-256 checksum'],
      ['base64', 'Base64', 'encode the file']
    ]
  };
  var NAMES = {
    pdf: 'PDF', image: 'image', heic: 'iPhone HEIC photo', svg: 'SVG image', docx: 'Word document', xlsx: 'Excel workbook',
    csv: 'CSV file', json: 'JSON file', xml: 'XML / YAML file', code: 'CSS / JS file', txt: 'text file', text: 'text file',
    audio: 'audio file', video: 'video', any: 'file'
  };

  /* Decide the kind from the extension, MIME type and magic bytes (bytes may be null).
     Magic bytes win, so a renamed file is still recognised. */
  function kindOf(name, type, bytes) {
    name = String(name || '').toLowerCase(); type = String(type || '').toLowerCase();
    var ext = (name.match(/\.([a-z0-9]+)$/) || [])[1] || '';
    if (bytes && bytes.length >= 4) {
      var b = bytes, s = String.fromCharCode.apply(null, Array.prototype.slice.call(b, 0, 12));
      if (s.slice(0, 4) === '%PDF') return 'pdf';
      if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return 'image';
      if (b[0] === 0x89 && s.slice(1, 4) === 'PNG') return 'image';
      if (s.slice(0, 4) === 'GIF8') return 'image';
      if (s.slice(0, 4) === 'RIFF' && s.slice(8, 12) === 'WEBP') return 'image';
      if (s.slice(0, 4) === 'RIFF' && s.slice(8, 12) === 'WAVE') return 'audio';
      if (s.slice(4, 8) === 'ftyp') {
        var brand = s.slice(8, 12);
        if (/^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(brand)) return 'heic';
        if (/^(M4A |M4B )$/.test(brand)) return 'audio';
        return 'video';
      }
      if (s.slice(0, 3) === 'ID3' || (b[0] === 0xFF && (b[1] & 0xE0) === 0xE0 && ext === 'mp3')) return 'audio';
      if (s.slice(0, 4) === 'OggS') return ext === 'ogv' ? 'video' : 'audio';
      if (b[0] === 0x1A && b[1] === 0x45 && b[2] === 0xDF && b[3] === 0xA3) return 'video';
      if (b[0] === 0x50 && b[1] === 0x4B) {          // ZIP container: Office files
        if (ext === 'docx') return 'docx';
        if (/^(xlsx|xlsm)$/.test(ext)) return 'xlsx';
        return 'any';
      }
      if (b[0] === 0xD0 && b[1] === 0xCF && ext === 'xls') return 'xlsx';
    }
    if (ext === 'pdf' || type === 'application/pdf') return 'pdf';
    if (ext === 'heic' || ext === 'heif' || /heic|heif/.test(type)) return 'heic';
    if (ext === 'svg' || type === 'image/svg+xml') return 'svg';
    if (/^(jpe?g|png|webp|gif|bmp|avif)$/.test(ext) || /^image\//.test(type)) return 'image';
    if (ext === 'docx') return 'docx';
    if (/^(xlsx|xlsm|xls)$/.test(ext)) return 'xlsx';
    if (ext === 'csv') return 'csv';
    if (ext === 'json') return 'json';
    if (/^(xml|ya?ml)$/.test(ext)) return 'xml';
    if (/^(css|js|mjs)$/.test(ext)) return 'code';
    if (ext === 'txt') return 'txt';
    if (/^(md|log|tsv|html?|sql)$/.test(ext) || /^text\//.test(type)) return type === 'text/plain' && !ext ? 'txt' : 'text';
    if (/^(mp3|wav|m4a|ogg|aac|flac)$/.test(ext) || /^audio\//.test(type)) return 'audio';
    if (/^(mp4|mov|webm|mkv|avi)$/.test(ext) || /^video\//.test(type)) return 'video';
    return 'any';
  }
  function toolsFor(kind) { return (T[kind] || T.any).slice(); }

  function handoff() { return window.FileHandoff && FileHandoff.supported ? FileHandoff : null; }

  /* Put the file where the tool page will find it, then go there. Never blocks the visitor:
     if storing fails or is slow, the tool simply opens and asks for the file. */
  function openTool(a, file, fill, newTab) {
    var h = handoff(), finished = false;
    function finish() {
      if (finished) return; finished = true;
      a.removeAttribute('aria-busy');
      if (newTab) { var w = window.open(a.href, '_blank'); if (!w) location.href = a.href; }
      else location.href = a.href;
    }
    if (!h) { finish(); return; }
    a.setAttribute('aria-busy', 'true');
    var label = a.querySelector('span'); if (label) label.textContent = 'Opening…';
    var timer = setTimeout(finish, 8000);
    h.put(file, { fill: fill || '' }).then(function () { clearTimeout(timer); finish(); }, function () { clearTimeout(timer); finish(); });
  }

  function render(box, file, kind) {
    box.textContent = '';
    var h = document.createElement('p'); h.style.cssText = 'margin:.2rem 0 .6rem;font-weight:600';
    var nm = document.createElement('span'); nm.textContent = file.name;
    nm.style.cssText = 'word-break:break-all';
    h.appendChild(document.createTextNode('Tools for your ' + NAMES[kind] + ' '));
    h.appendChild(nm);
    var sz = document.createElement('span'); sz.className = 'info'; sz.textContent = ' (' + (typeof formatSize === 'function' ? formatSize(file.size) : file.size + ' bytes') + ')';
    h.appendChild(sz);
    box.appendChild(h);
    var g = document.createElement('div'); g.className = 'ff-grid';
    toolsFor(kind).forEach(function (t) {
      var a = document.createElement('a'); a.className = 'ff-item'; a.href = '/tools/' + t[0];
      var s = document.createElement('strong'); s.textContent = t[1];
      var d = document.createElement('span'); d.textContent = t[2]; d.setAttribute('data-desc', t[2]);
      a.appendChild(s); a.appendChild(d); g.appendChild(a);
      a.addEventListener('click', function (e) {
        if (e.defaultPrevented || e.button !== 0) return;
        e.preventDefault();
        openTool(a, file, t[3], e.ctrlKey || e.metaKey || e.shiftKey);
      });
      a.addEventListener('auxclick', function (e) {      // middle click: open in a new tab, file included
        if (e.button !== 1) return;
        e.preventDefault();
        openTool(a, file, t[3], true);
      });
    });
    box.appendChild(g);
    var n = document.createElement('p'); n.className = 'info'; n.style.margin = '.6rem 0 0';
    n.textContent = handoff()
      ? 'Click a tool and your file opens in it. It is passed on this device only and has not been uploaded.'
      : 'Open a tool and choose the file again there: this browser cannot pass it on. Your file has not been uploaded.';
    box.appendChild(n);
    box.style.display = 'block';
  }

  function hasFiles(e) {
    var t = e.dataTransfer && e.dataTransfer.types;
    return !!t && Array.prototype.indexOf.call(t, 'Files') > -1;
  }

  function attach(dropId, inputId, outId) {
    var drop = document.getElementById(dropId), inp = document.getElementById(inputId), out = document.getElementById(outId);
    if (!drop || !inp || !out) return;
    function handle(files) {
      var f = files && files[0]; if (!f) return;
      var fr = new FileReader();
      fr.onload = function () { render(out, f, kindOf(f.name, f.type, new Uint8Array(fr.result))); out.scrollIntoView({ block: 'nearest' }); };
      fr.onerror = function () { render(out, f, kindOf(f.name, f.type, null)); };
      fr.readAsArrayBuffer(f.slice(0, 16));
      inp.value = '';
    }
    /* the whole box opens the picker, not just one line of text in it */
    drop.addEventListener('click', function (e) { if (e.target !== inp) inp.click(); });
    drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } });
    /* a file dropped anywhere on the page goes to the finder; without this the browser
       opens the file in the tab and leaves the site */
    var depth = 0;
    document.addEventListener('dragenter', function (e) { if (hasFiles(e)) { depth++; drop.classList.add('dragover'); } });
    document.addEventListener('dragover', function (e) { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
    document.addEventListener('dragleave', function (e) { if (hasFiles(e) && --depth <= 0) { depth = 0; drop.classList.remove('dragover'); } });
    document.addEventListener('drop', function (e) {
      if (!hasFiles(e)) return;
      e.preventDefault(); depth = 0; drop.classList.remove('dragover');
      handle(e.dataTransfer.files);
    });
    inp.addEventListener('change', function () { handle(inp.files); });
  }

  window.FileFinder = { kindOf: kindOf, toolsFor: toolsFor, attach: attach, TOOLS: T };
})();
