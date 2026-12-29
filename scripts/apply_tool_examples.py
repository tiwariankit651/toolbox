#!/usr/bin/env python3
"""Insert a 'Worked example' section (scripts/data/examples/<tool>.html) on a tool page,
directly under the tool and above its FAQ. Fenced by markers, so re-running replaces it.

Every number in an example must come from running the tool itself (see the measurement
notes in the commit that added it); an example that is not reproducible is worse than none.
Run:  python3 scripts/apply_tool_examples.py"""
import re, os
ROOT = '/home/eiwantk/toolbox'
SRC = f'{ROOT}/scripts/data/examples'
START, END = '<!-- tool-example:start -->', '<!-- tool-example:end -->'
SPACER = re.compile(r'<div style="min-height:90px">\s*\n\s*<!-- tool-faq:start -->')

def main():
    n = 0
    for name in sorted(os.listdir(SRC)):
        tool = name[:-5]
        f = f'{ROOT}/tools/{tool}.html'
        body = open(f'{SRC}/{name}', encoding='utf-8').read().strip()
        block = f'{START}<div class="tool-section" id="worked-example" style="margin-top:1.5rem">\n{body}\n</div>{END}'
        c = open(f, encoding='utf-8').read(); o = c
        # Take any earlier copy out first (exact inverse of the insertion below), so a changed
        # anchor rule moves the block instead of duplicating it and re-running changes nothing.
        c = re.sub(re.escape(START) + r'.*?' + re.escape(END) + r'\n\n', '', c, flags=re.S)
        spacer = SPACER.search(c)
        howto = '<div class="tool-section" style="margin-top:1.5rem"><h2>How to Use This Tool</h2>'
        if spacer:                                    # FAQ sits in the spacer div right under the tool
            i = spacer.start()
        elif c.count(howto) == 1:                     # older layout: before "How to Use", i.e. under the tool
            i = c.index(howto)
        else:
            assert c.count('<!-- tool-faq:start -->') == 1, f'{tool}: no anchor found'
            i = c.index('<!-- tool-faq:start -->')
        c = c[:i] + block + '\n\n' + c[i:]
        if c != o:
            open(f, 'w', encoding='utf-8').write(c); n += 1
    print(f'{n} tool pages updated')

main()
