#!/usr/bin/env python3
"""Retire blog posts that Search Console shows Google does not want, and keep the rest of the site tidy.

Why: 117 of 134 posts were "Crawled / Discovered - currently not indexed", the whole blog earned 251
impressions and 3 clicks in nine months, and a pile of generic posts is exactly what an AdSense
"low value content" review looks at. Tools (100 of 145 indexed) are untouched.

Rule used to pick the posts (data from the Search Console exports of 30 Dec 2026): a post stays if it is
indexed, was improved on 2 Dec and has not been re-crawled yet, belongs to the site's own niche
(government forms, photos, PDFs, signatures, salary/loan documents), has 5+ impressions, or is 1,300+
words. What is left (shorter, generic, no traffic) is retired:
  - a post with a stronger post on the same question goes to that post,
  - otherwise to the tool page the post is about (one to the home page).

For every retired post this script:
  1. deletes blog/<slug>.html and adds 301s for /blog/<slug> and /blog/<slug>.html in _redirects
     (older redirects that ended at the retired post are re-pointed, so there are no chains),
  2. removes it from sitemap-blog.xml and from the blog index,
  3. removes it from the curated lists in related_articles.py and tool_guide_links.py,
  4. removes list items that only link to it and re-points every other link to the 301 target
     (a link to a URL that redirects is something the indexing guard refuses).
Afterwards run related_articles.py, tool_guide_links.py and sync_blog_links.py to rebuild the
generated blocks. It refuses to run twice."""
import os, re, sys, glob, subprocess

ROOT = '/home/eiwantk/toolbox'
os.chdir(ROOT)

# slug (under /blog/) -> where it redirects
RETIRE = {
    'age-calculator-exact-age-birthday-countdown': '/tools/age-calculator',
    'ambient-noise-for-study-focus': '/tools/ambient-noise',
    'best-budgeting-methods-for-beginners-india': '/blog/track-monthly-expenses-free',
    'best-free-alternatives-canva-photoshop': '/blog/complete-guide-image-editing-tools-free',
    'best-free-pdf-tools-online-2026': '/blog/how-to-merge-pdf-files-online',
    'best-free-url-shorteners-2026': '/tools/url-shortener',
    'best-study-techniques-for-competitive-exams-india': '/blog/flashcard-spaced-repetition-exam-prep',
    'bmi-calculator-healthy-weight-guide-india': '/tools/bmi-calculator',
    'build-vocabulary-for-competitive-exams': '/tools/vocab-builder',
    'byaj-sainkda-interest-calculation-guide': '/tools/interest-calculator',
    'check-color-contrast-accessibility': '/tools/contrast-checker',
    'check-ip-address-online-free': '/tools/ip-lookup',
    'check-plagiarism-free-online': '/tools/plagiarism-checker',
    'color-palette-generator-for-web-design': '/tools/color-picker',
    'complete-guide-online-privacy-tools-2026': '/',
    'create-certificates-online-free': '/tools/certificate-generator',
    'css-gradient-design-tips-for-beginners': '/tools/gradient-generator',
    'daily/profit-loss-shortcuts-banking-ssc': '/tools/percentage-calc',
    'download-instagram-reels-guide': '/tools/instagram-toolkit',
    'extract-colors-from-images': '/tools/color-extractor',
    'free-citation-generator-apa-mla-guide': '/tools/citation-generator',
    'free-online-kanban-todo-list': '/tools/todo',
    'government-exam-calendar-2026': '/tools/exam-calendar',
    'how-to-compare-text-files-online': '/tools/diff-checker',
    'how-to-create-study-timetable-that-works': '/tools/timetable',
    'how-to-make-flashcards-for-exam-preparation': '/blog/flashcard-spaced-repetition-exam-prep',
    'how-to-make-resume-for-freshers-free': '/tools/resume-builder',
    'how-to-prepare-for-typing-test-30-days': '/blog/improve-typing-speed-tips',
    'how-to-read-faster-speed-reading-tips': '/tools/speed-reader',
    'how-to-summarize-articles-quickly': '/tools/summarizer',
    'how-to-track-daily-habits-build-streaks': '/tools/habit-tracker',
    'how-to-trim-audio-online-free': '/tools/audio-trimmer',
    'how-to-type-faster-for-government-exams': '/blog/improve-typing-speed-tips',
    'how-to-use-countdown-timer-for-productivity': '/tools/countdown',
    'how-to-use-kanban-board-for-students': '/blog/kanban-board-kya-hai-project-management',
    'html-live-editor-free-online': '/tools/html-editor',
    'invoice-numbering-system-freelancers-india': '/blog/how-to-create-professional-invoice-gst-free',
    'json-format-kaise-kare-developers-guide': '/tools/json-formatter',
    'loan-comparison-calculator-guide': '/blog/emi-calculator-home-loan-car-loan-guide',
    'loan-prepayment-benefits-save-lakhs': '/blog/emi-calculator-home-loan-car-loan-guide',
    'lorem-ipsum-kya-hai-dummy-text-guide': '/tools/lorem-generator',
    'mind-mapping-for-study-brainstorm': '/blog/best-note-taking-methods-for-students',
    'online-pdf-editor-vs-adobe-acrobat-comparison': '/blog/how-to-edit-pdf-without-adobe-free',
    'paraphrasing-tool-for-students-free': '/tools/paraphraser',
    'percentage-calculation-tricks-shortcut': '/tools/percentage-calc',
    'practice-previous-year-questions-free': '/tools/quiz-maker',
    'presentation-timer-viva-tips': '/tools/presentation-timer',
    'record-screen-with-camera-pip': '/blog/free-screen-recorder-no-install-browser',
    'screenshot-mein-sensitive-info-kaise-hide-kare': '/tools/digital-cleanup',
    'sip-vs-lumpsum-investment-calculator': '/tools/sip-calculator',
    'syllabus-tracker-government-exams': '/tools/syllabus-tracker',
    'ultimate-guide-pdf-editing-online-free': '/blog/how-to-edit-pdf-without-adobe-free',
    'unit-converter-guide-all-conversions': '/tools/unit-converter',
    'upscale-enhance-images-online-free': '/blog/how-to-increase-image-size-without-losing-quality',
    'write-cover-letter-for-job': '/tools/cover-letter',
    'youtube-timestamp-links-guide': '/tools/yt-timestamp',
}


def main():
    gone = [s for s in RETIRE if not os.path.exists(f'blog/{s}.html')]
    if gone: sys.exit(f'already retired? missing: {gone[:3]}')
    for s, t in RETIRE.items():
        if t.startswith('/blog/'):
            assert t[6:] not in RETIRE and os.path.exists(f'blog/{t[6:]}.html'), (s, t)
        elif t != '/':
            assert os.path.exists(f'tools/{t[7:]}.html'), (s, t)

    # 1. redirects
    red = open('_redirects', encoding='utf-8').read()
    for s, t in RETIRE.items():
        red = re.sub(rf'(\s)/blog/{re.escape(s)}(\s+301)', rf'\1{t}\2', red)
    red = red.rstrip('\n') + '\n'
    for s, t in RETIRE.items():
        red += f'/blog/{s}  {t}  301\n/blog/{s}.html  {t}  301\n'
    open('_redirects', 'w', encoding='utf-8').write(red)
    for s in RETIRE: os.remove(f'blog/{s}.html')

    # 2. sitemap and blog index
    sm = open('sitemap-blog.xml', encoding='utf-8').read()
    for s in RETIRE:
        sm = re.sub(rf'\s*<url><loc>https://freetoolhubs\.com/blog/{re.escape(s)}</loc>.*?</url>', '', sm, flags=re.S)
    open('sitemap-blog.xml', 'w', encoding='utf-8').write(sm)
    ix = open('blog/index.html', encoding='utf-8').read()
    for s in RETIRE:
        ix = re.sub(rf'[ \t]*<li><a href="{re.escape(s)}"[^>]*>.*?</a></li>\n?', '', ix, flags=re.S)
    open('blog/index.html', 'w', encoding='utf-8').write(ix)

    # 3. curated lists in the generator scripts
    for f in ('scripts/related_articles.py', 'scripts/tool_guide_links.py'):
        c = open(f, encoding='utf-8').read()
        for s in RETIRE:
            q = re.escape(s)
            c = re.sub(rf"'{q}'\s*,\s*", '', c)          # not the last item of its list
            c = re.sub(rf",\s*'{q}'(?=\s*[\]\n)])", '', c)   # last item
            c = re.sub(rf"\[\s*'{q}'\s*\]", '[]', c)        # only item
        open(f, 'w', encoding='utf-8').write(c)

    # 4. links in pages
    n = 0
    for f in subprocess.check_output(['git', 'ls-files', '*.html'], text=True).split():
        if not os.path.exists(f): continue
        c = open(f, encoding='utf-8').read(); o = c
        for s, t in RETIRE.items():
            q = re.escape(s)
            c = re.sub(rf'[ \t]*<li><a href="/blog/{q}"[^>]*>(?:(?!</li>).)*?</a></li>\n?', '', c, flags=re.S)
            c = re.sub(rf'href="/blog/{q}(\.html)?"', f'href="{t}"', c)
        if c != o:
            open(f, 'w', encoding='utf-8').write(c); n += 1
    print(f'retired {len(RETIRE)} posts; {n} pages had links removed or re-pointed')


if __name__ == '__main__':
    main()
