#!/usr/bin/env python3
"""Merge near-duplicate blog posts into one stronger post (Search Console
'Crawled - currently not indexed': Google indexed one of each pair and
skipped the other).

For every pair: the sections of the removed post that the kept post does not
already cover are appended to the kept post (before its call-to-action box),
the removed post is deleted, a 301 is added to _redirects, and every internal
link to the removed post is pointed at the kept post. Run once; it refuses to
run if a removed post is already gone.

Chosen pairs (5): both posts answered the same search, with the same title or
the same intent. The other 5 'overlapping' pairs answer different questions
(e.g. IBPS vs UPSC photo rules, signature legality vs how-to) and stay."""
import os, re, html, subprocess, sys

ROOT = '/home/eiwantk/toolbox'
os.chdir(ROOT)

# kept, removed, list of H2 titles (prefix match) to carry over from the removed post
PAIRS = [
    ('best-free-online-tools-for-students-2026', 'free-online-tools-every-student-needs-2026',
     ['⌨️ For Competitive Exams', 'My Personal Recommendation']),
    ('how-to-use-countdown-timer-for-productivity', 'countdown-timer-for-exams-events',
     ['Countdown Timers for Event Planning', 'Exam Preparation Checklist']),
    ('resize-photo-for-government-forms', 'image-resize-for-online-forms-complete-guide',
     ['Complete Photo Size Requirements', 'Understanding Pixels vs CM vs Inches', 'Signature Photo Tips',
      'Last-Minute Emergency']),
    ('how-to-create-qr-code-for-business-free', 'qr-code-kaise-banaye-free-with-logo',
     ['QR Code With Logo', 'WiFi QR Code', 'vCard QR Code', 'Common Mistakes Jo Avoid Karni Hain']),
    ('best-pomodoro-technique-for-upsc', 'pomodoro-technique-study-schedule-for-exams',
     ['Sample Daily Schedule for UPSC/SSC Aspirants', 'What to Do During Breaks',
      'Modified Pomodoro for Different Exam Types']),
]

CTA = '<div style="margin:2rem 0;padding:1.5rem;background:var(--card);border-radius:12px;text-align:center">'
REL = '<!-- related-articles:start -->'


def sections(c):
    """(title, html) for each H2 section of the article body."""
    a = c.index('<h1')
    b = c.index(CTA, a) if CTA in c[a:] else c.index(REL)
    seg = c[a:b]
    idx = [m.start() for m in re.finditer(r'<h2[\s>]', seg)]
    out = []
    for i, s in enumerate(idx):
        e = idx[i + 1] if i + 1 < len(idx) else len(seg)
        part = seg[s:e]
        t = html.unescape(re.sub(r'<[^>]+>', '', re.search(r'<h2[^>]*>(.*?)</h2>', part, re.S).group(1))).strip()
        out.append((t, part.rstrip()))
    return out


def main():
    for kept, gone, _ in PAIRS:
        if not os.path.exists(f'blog/{gone}.html'):
            sys.exit(f'already merged? blog/{gone}.html is missing')
    redirects = open('_redirects', encoding='utf-8').read()
    for kept, gone, want in PAIRS:
        kc = open(f'blog/{kept}.html', encoding='utf-8').read()
        gc = open(f'blog/{gone}.html', encoding='utf-8').read()
        have = {t.lower() for t, _ in sections(kc)}
        carried = []
        for t, part in sections(gc):
            if any(t.startswith(w) for w in want) and t.lower() not in have:
                carried.append(part)
        assert len(carried) == len(want), (gone, len(carried), want)
        add = '\n'.join(carried) + '\n'
        # links inside carried text that point at the removed post or at itself make no sense
        add = add.replace(f'/blog/{gone}"', f'/blog/{kept}"')
        a = kc.index('<h1')
        pos = kc.index(CTA, a) if CTA in kc[a:] else kc.index(REL)
        kc = kc[:pos] + add + kc[pos:]
        open(f'blog/{kept}.html', 'w', encoding='utf-8').write(kc)
        os.remove(f'blog/{gone}.html')
        # 301s: clean URL and the old .html form; also re-point any chain that ended at the removed post
        redirects = re.sub(rf'(\s)/blog/{re.escape(gone)}(\s+301)', rf'\1/blog/{kept}\2', redirects)
        redirects = redirects.rstrip('\n') + (f'\n/blog/{gone}  /blog/{kept}  301'
                                              f'\n/blog/{gone}.html  /blog/{kept}  301\n')
        print(f'merged {gone} -> {kept} (+{len(carried)} sections)')
    open('_redirects', 'w', encoding='utf-8').write(redirects)

    # point every internal link at the kept post
    files = subprocess.check_output(['git', 'ls-files', '*.html', '*.xml', '*.json'], cwd=ROOT).decode().split()
    n = 0
    for f in files:
        if not os.path.exists(f): continue
        c = open(f, encoding='utf-8').read(); o = c
        for kept, gone, _ in PAIRS:
            c = re.sub(rf'(/blog/){re.escape(gone)}(\.html)?(?=["#?<\s])', rf'\g<1>{kept}', c)
        if f.endswith('.xml'):
            # a sitemap must list each URL once
            seen = set()
            def dedupe(m):
                loc = re.search(r'<loc>([^<]+)</loc>', m.group(0)).group(1)
                if loc in seen: return ''
                seen.add(loc); return m.group(0)
            c = re.sub(r'\s*<url>.*?</url>', dedupe, c, flags=re.S)
        if c != o:
            open(f, 'w', encoding='utf-8').write(c); n += 1
    print('files with links updated:', n)


if __name__ == '__main__':
    main()
