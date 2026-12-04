#!/usr/bin/env python3
"""Give every tool page a 'Related Guides & Articles' block with up to 3 guides
that are actually about that tool.

Before this, 36 tool pages had fewer than 3 guide links, and 13 showed the
same generic three (a student round-up, a PDF list, an image-upscaling post)
even on pages like IP Lookup or Stopwatch. Google uses internal links to judge
which pages matter, so guides that no tool page linked to looked unimportant.

How guides are chosen, in order:
  1. posts whose body links to this tool, ranked by how often they mention it
     and whether the tool slug is in the post's own slug (the dedicated guide);
  2. posts in the same topic cluster as those (scripts/related_articles.py);
  3. nothing generic: a tool with fewer matching guides keeps only those.
Idempotent: the existing block is replaced in place."""
import os, re, html, subprocess, collections, importlib.util

ROOT = '/home/eiwantk/toolbox'
os.chdir(ROOT)
spec = importlib.util.spec_from_file_location('ra', 'scripts/related_articles.py')
ra = importlib.util.module_from_spec(spec); spec.loader.exec_module(ra)
CLUSTER_OF = {s: k for k, v in ra.CLUSTERS.items() for s in v}

# Tools with no guide of their own: the closest real topic, picked by hand
# (a stopwatch page linking to a PDF list helps nobody).
MANUAL = {
    'aspect-ratio': ['resize-photo-for-government-forms', 'how-to-increase-image-size-without-losing-quality', 'instagram-caption-formatting-tips'],
    'blur-face': ['screenshot-mein-sensitive-info-kaise-hide-kare', 'remove-exif-metadata-from-photos', 'complete-guide-online-privacy-tools-2026'],
    'cgpa-calculator': ['percentage-calculation-tricks-shortcut', 'how-to-make-resume-for-freshers-free', 'best-study-techniques-for-competitive-exams-india'],
    'crop-image': ['resize-photo-for-government-forms', 'passport-size-photo-kaise-banaye-mobile-se', 'compress-photo-under-20kb-50kb-100kb'],
    'css-js-minifier': ['html-live-editor-free-online', 'css-gradient-design-tips-for-beginners', 'best-free-tools-for-developers-2026'],
    'excel-to-pdf': ['excel-to-csv-conversion-guide', 'best-free-pdf-tools-online-2026', 'how-to-merge-pdf-files-online'],
    'graph-plotter': ['formula-sheet-math-physics-chemistry', 'unit-converter-guide-all-conversions', 'best-study-techniques-for-competitive-exams-india'],
    'hash-generator': ['strong-password-kaise-banaye-tips', 'complete-guide-online-privacy-tools-2026', 'best-free-tools-for-developers-2026'],
    'jwt-decoder': ['json-format-kaise-kare-developers-guide', 'best-free-tools-for-developers-2026', 'complete-guide-online-privacy-tools-2026'],
    'ocr': ['how-to-make-pdf-from-phone-photos', 'how-to-summarize-articles-quickly', 'best-note-taking-methods-for-students'],
    'pdf-grayscale': ['how-to-compress-pdf-for-government-portals', 'best-free-pdf-tools-online-2026', 'how-to-make-pdf-from-phone-photos'],
    'pdf-organize': ['how-to-split-pdf-extract-pages-free', 'how-to-merge-pdf-files-online', 'best-free-pdf-tools-online-2026'],
    'pdf-page-numbers': ['how-to-merge-pdf-files-online', 'how-to-edit-pdf-without-adobe-free', 'best-free-pdf-tools-online-2026'],
    'pdf-to-text': ['how-to-summarize-articles-quickly', 'how-to-edit-pdf-without-adobe-free', 'best-free-pdf-tools-online-2026'],
    'periodic-table': ['formula-sheet-math-physics-chemistry', 'flashcard-spaced-repetition-exam-prep', 'best-study-techniques-for-competitive-exams-india'],
    'quote-generator': ['instagram-caption-formatting-tips', 'fancy-fonts-for-instagram-bio', 'best-free-meme-generators-online'],
    'rotate-image': ['remove-exif-metadata-from-photos', 'resize-photo-for-government-forms', 'complete-guide-image-editing-tools-free'],
    'stopwatch': ['how-to-use-countdown-timer-for-productivity', 'presentation-timer-viva-tips', 'best-pomodoro-technique-for-upsc'],
    'svg-to-png': ['favicon-and-icons-placeholder'],
    'text-compare': ['how-to-compare-text-files-online', 'check-plagiarism-free-online', 'make-ai-text-sound-human'],
    'thumbnail-preview': ['youtube-timestamp-links-guide', 'instagram-caption-formatting-tips', 'best-free-alternatives-canva-photoshop'],
    'translator': ['check-grammar-online-free', 'paraphrasing-tool-for-students-free', 'build-vocabulary-for-competitive-exams'],
    'unix-timestamp': ['timezone-meeting-planning-guide', 'json-format-kaise-kare-developers-guide', 'best-free-tools-for-developers-2026'],
    'upsc-bundle': ['best-pomodoro-technique-for-upsc', 'essay-outline-generator-upsc', 'syllabus-tracker-government-exams'],
    'uuid-generator': ['json-format-kaise-kare-developers-guide', 'binary-hex-decimal-conversion-explained', 'best-free-tools-for-developers-2026'],
    'word-to-pdf': ['how-to-make-resume-for-freshers-free', 'how-to-compress-pdf-for-government-portals', 'how-to-merge-pdf-files-online'],
    'xml-yaml-formatter': ['json-format-kaise-kare-developers-guide', 'json-to-csv-conversion-guide', 'best-free-tools-for-developers-2026'],
    'yt-thumbnail-downloader': ['youtube-timestamp-links-guide', 'download-instagram-reels-guide', 'convert-video-to-gif-online-free'],
    'crontab': ['timezone-meeting-planning-guide', 'best-free-tools-for-developers-2026', 'regex-tester-guide'],
    'favicon-generator': ['color-palette-generator-for-web-design', 'html-live-editor-free-online', 'best-free-tools-for-developers-2026'],
    'sql-formatter': ['json-format-kaise-kare-developers-guide', 'excel-to-csv-conversion-guide', 'best-free-tools-for-developers-2026'],
    'coin-flip': ['random-name-picker-team-generator'],
    'base64': ['json-format-kaise-kare-developers-guide', 'html-live-editor-free-online', 'best-free-tools-for-developers-2026'],
    'collage-maker': ['best-free-alternatives-canva-photoshop', 'instagram-caption-formatting-tips', 'complete-guide-image-editing-tools-free'],
    'barcode-generator': ['how-to-create-qr-code-for-business-free', 'how-to-create-professional-invoice-gst-free', 'invoice-numbering-system-freelancers-india'],
    'speech-to-text': ['text-to-speech-kaise-use-kare-free', 'how-to-summarize-articles-quickly', 'best-note-taking-methods-for-students'],
    'text-tools': ['how-to-compare-text-files-online', 'instagram-caption-formatting-tips', 'lorem-ipsum-kya-hai-dummy-text-guide'],
    'word-counter': ['essay-outline-generator-upsc', 'how-to-summarize-articles-quickly', 'check-grammar-online-free'],
    'ip-lookup': ['check-ip-address-online-free', 'complete-guide-online-privacy-tools-2026', 'strong-password-kaise-banaye-tips'],
}
MANUAL['password-generator'] = ['strong-password-kaise-banaye-tips', 'complete-guide-online-privacy-tools-2026', 'html-live-editor-free-online']
MANUAL['passport-photo-sheet'] = ['passport-size-photo-kaise-banaye-mobile-se', 'government-job-photo-requirements-all-exams', 'photo-background-white-kaise-kare-free']
MANUAL['id-card-print'] = ['how-to-fill-ssc-form-online-step-by-step', 'complete-guide-online-privacy-tools-2026', 'how-to-make-pdf-from-phone-photos']
MANUAL['kruti-dev-to-unicode'] = ['typing-test-hindi-english-ssc', 'how-to-prepare-for-typing-test-30-days', 'how-to-type-faster-for-government-exams']
MANUAL['sign-pdf'] = ['create-digital-signature-for-documents', 'digital-signature-vs-electronic-signature-india', 'online-signature-kaise-banaye-free']
MANUAL['protect-pdf'] = ['strong-password-kaise-banaye-tips', 'complete-guide-online-privacy-tools-2026', 'best-free-pdf-tools-online-2026']
MANUAL['unlock-pdf'] = ['best-free-pdf-tools-online-2026', 'how-to-merge-pdf-files-online', 'how-to-compress-pdf-for-government-portals']
MANUAL['svg-to-png'] = ['color-palette-generator-for-web-design', 'complete-guide-image-editing-tools-free', 'css-gradient-design-tips-for-beginners']

BLOCK = re.compile(r'<div class="tool-section" style="margin-top:1\.5rem"><h2>📚 Related Guides (?:&amp;|&) Articles</h2>.*?</ul></div>', re.S)


def posts():
    fs = subprocess.check_output(['git', 'ls-files', 'blog/*.html', 'blog/daily/*.html'], text=True).split()
    out = {}
    for f in fs:
        if f == 'blog/index.html' or not os.path.exists(f): continue
        c = open(f, encoding='utf-8').read()
        if 'noindex' in c: continue
        a = c.index('<h1'); e = c.find('<!-- related-articles:start -->'); e = e if e > 0 else len(c)
        h1 = html.unescape(re.sub(r'<[^>]+>', '', re.search(r'<h1[^>]*>(.*?)</h1>', c, re.S).group(1))).strip()
        h1 = re.sub(r'^[^\w(]+', '', h1).strip()
        out[f[5:-5]] = (h1, collections.Counter(re.findall(r'href="(?:\.\./tools/|/tools/)([a-z0-9-]+)"', c[a:e])))
    return out


def main():
    P = posts()
    changed = 0; few = []
    for f in sorted(os.listdir('tools')):
        if not f.endswith('.html'): continue
        tool = f[:-5]; path = 'tools/' + f
        c = open(path, encoding='utf-8').read()
        SYN = {'image': ['image', 'photo'], 'compressor': ['compress'], 'calculator': ['calculator', 'calculation'],
               'converter': ['convert'], 'merger': ['merge'], 'splitter': ['split'], 'resizer': ['resize'],
               'pomodoro': ['pomodoro'], 'whatsapp': ['whatsapp'], 'direct': [], 'calc': ['percentage', 'calculation']}
        words = [x for w in tool.split('-') if len(w) > 2 and w not in ('online', 'free', 'tool', 'maker', 'generator')
                 for x in SYN.get(w, [w])]
        def score(s):
            h1, cnt = P[s]
            # a guide about this tool: its slug or title names the tool; then how much of the
            # post is about it (share of its tool links that point here, not raw count); round-ups last
            named = sum(w in s or w in h1.lower() for w in words)
            share = cnt[tool] / max(1, sum(cnt.values()))
            roundup = any(k in s for k in ('best-free', 'complete-guide', 'every-student', 'all-exams'))
            return (named, not roundup, share, cnt[tool])
        direct = sorted((s for s in P if P[s][1][tool]), key=score, reverse=True)
        # a guide that merely mentions the tool in a round-up is not "about" it
        direct = [s for s in direct if score(s)[0] or P[s][1][tool] / max(1, sum(P[s][1].values())) >= 0.25]
        picks = list(MANUAL.get(tool, []))
        for s in direct:
            if s not in picks and len(picks) < 3: picks.append(s)
        if len(picks) < 3:
            # same topic cluster as the best direct guide, still about this tool's subject
            for d in direct[:1]:
                for s in ra.CLUSTERS.get(CLUSTER_OF.get(d, ''), []):
                    if s in P and s not in picks and len(picks) < 3: picks.append(s)
        if len(picks) < 3: few.append((tool, len(picks)))
        if not picks: continue
        items = ''.join(f'<li><a href="/blog/{s}">{html.escape(P[s][0])}</a></li>' for s in picks)
        block = (f'<div class="tool-section" style="margin-top:1.5rem"><h2>📚 Related Guides &amp; Articles</h2>'
                 f'<ul style="margin-left:1.5rem;line-height:2.2">{items}</ul></div>')
        for s in MANUAL.get(tool, []): assert s in P, (tool, 'no such post', s)
        m = list(BLOCK.finditer(c))
        if m:
            assert len(m) == 1, (path, len(m))
            new = c[:m[0].start()] + block + c[m[0].end():]
        else:
            anchor = '<div class="tool-section" style="margin-top:1.5rem"><h2>🔗 Related Tools</h2>'
            assert c.count(anchor) == 1, (path, 'no Related Tools block')
            i = c.index(anchor)
            new = c[:i] + block + '\n  ' + c[i:]
        if new != c:
            open(path, 'w', encoding='utf-8').write(new); changed += 1
    print('tool pages updated:', changed)
    print('tools with fewer than 3 matching guides:', len(few), few)


if __name__ == '__main__':
    main()
