#!/usr/bin/env python3
"""Set each sitemap <lastmod> to the date the page's file last changed.

All 139 blog URLs carried the same lastmod (2026-10-26), so the date told
Google nothing about which pages had actually changed, and Google says it
ignores lastmod values that aren't consistently accurate. The date now comes
from the file's last git commit; a file with uncommitted changes gets today's
date (run this right before committing). Idempotent.

Only <lastmod> is touched; <loc>, order and the other tags stay as they are."""
import os, re, subprocess, datetime

ROOT = '/home/eiwantk/toolbox'
SITE = 'https://freetoolhubs.com'
os.chdir(ROOT)
today = datetime.date.today().isoformat()
dirty = set(subprocess.check_output(['git', 'status', '--porcelain'], text=True).split('\n'))
dirty = {l[3:].strip() for l in dirty if l.strip()}


def file_for(loc):
    p = loc[len(SITE):] or '/'
    if p.endswith('/'):
        f = p.lstrip('/') + 'index.html'
    else:
        f = p.lstrip('/') + '.html'
    return f if os.path.exists(f) else None


def last_change(f):
    if f in dirty:
        return today
    d = subprocess.check_output(['git', 'log', '-1', '--format=%cs', '--', f], text=True).strip()
    return d or today


changed = 0
for sm in sorted(x for x in os.listdir('.') if re.fullmatch(r'sitemap-[a-z]+\.xml', x)):
    c = open(sm, encoding='utf-8').read()
    def fix(m):
        global changed
        loc = m.group(1)
        f = file_for(loc)
        assert f, f'{sm}: no file for {loc}'
        d = last_change(f)
        new = re.sub(r'<lastmod>[^<]*</lastmod>', f'<lastmod>{d}</lastmod>', m.group(0))
        if '<lastmod>' not in new:
            new = new.replace('</loc>', f'</loc><lastmod>{d}</lastmod>', 1)
        if new != m.group(0): changed += 1
        return new
    c2 = re.sub(r'<url><loc>([^<]+)</loc>.*?</url>', fix, c, flags=re.S)
    if c2 != c:
        open(sm, 'w', encoding='utf-8').write(c2)
print('lastmod updated on', changed, 'URLs')
