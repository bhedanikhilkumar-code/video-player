#!/usr/bin/env python3
"""Fail when a rule removes the focus ring and nothing puts one back.

Round 8303 found a search box that set `outline: none` at ID specificity, so the app's 3px :focus-visible ring never
showed on it: the rule was present and lost. Round 3572 shows the other side - `#lpSeekBar:focus-visible` sets
outline: none on purpose and draws a two-tone box-shadow ring on the wrapper instead, with its contrast numbers in a
comment. Both are legitimate; what is not legitimate is a control that takes the ring away and gives nothing back.

This is a script, not a gate step, until it has run a night without a false positive: a guard that cries wolf gets
switched off, and that is worse than no guard. Run it by hand:

    python3 scripts/check-focus-rings.py index.html

It prints one OK line per base selector that keeps a visible focus state and one NO line per base selector that does
not, and exits 1 if there is any NO.
"""
import re
import sys

OUTLINE_NONE = re.compile(r'outline\s*:\s*(none|0(px)?)\b', re.I)
OUTLINE_VISIBLE = re.compile(r'outline\s*:\s*(?!none|0(px)?\b)[^;]+', re.I)
SHADOW = re.compile(r'box-shadow\s*:\s*(?!none\b)[^;]+', re.I)
# A border-colour or background change is a weaker indicator than a ring, but it is an indicator: WCAG 2.4.7 asks for a
# visible focus state, not a ring specifically, and the notes boxes in this file use exactly that.
BORDER = re.compile(r'(border(-top|-bottom|-left|-right)?(-color)?|background(-color)?)\s*:\s*(?!none\b)[^;]+', re.I)


def style_blocks(html):
    """Only the CSS: a <style> block's contents. Rules were being read out of the scripts and the markup otherwise,
    and a selector like ")(); </script> <style id=...> #box" is not a selector."""
    return '\n'.join(m.group(1) for m in re.finditer(r'<style\b[^>]*>(.*?)</style>', html, flags=re.S))


def rules(text):
    """(selector list, declarations) for every innermost rule. @media wrappers carry no declarations themselves."""
    text = re.sub(r'/\*.*?\*/', '', text, flags=re.S)
    out = []
    for m in re.finditer(r'([^{}]+)\{([^{}]*)\}', text):
        sel = ' '.join(m.group(1).split())
        decls = m.group(2)
        if not sel or sel.startswith('@'):
            continue
        out.append((sel, decls))
    return out


def parts(selector):
    return [' '.join(p.split()) for p in selector.split(',') if p.strip()]


def last_compound(selector):
    """The final simple selector of a part: ".note-box" in "#library .pl-paste .note-box", "#box" in ":root #box"."""
    return re.split(r'[\s>+~]+', selector.strip())[-1]


def guarded(base, all_rules):
    """Whether some rule puts a visible focus state back on this element.

    Matching is on the last compound selector, because the same element is written several ways in this file: the paste
    box is "#library .pl-paste .note-box" in one rule and "#plPasteBox" in another, and a selector-level match called
    that a missing ring when the element had one. This checks presence, not victory: a rule that is present and loses on
    specificity - the 8303 failure - passes this and only a computed-style probe can catch it.
    """
    want = last_compound(re.sub(r':(focus-visible|focus-within|focus)\b.*$', '', base))
    for sel, decls in all_rules:
        if not (OUTLINE_VISIBLE.search(decls) or SHADOW.search(decls) or BORDER.search(decls)):
            continue
        for p in parts(sel):
            if last_compound(re.sub(r':(focus-visible|focus-within|focus)\b.*$', '', p)) == want:
                return True
    return False


def audit(text):
    all_rules = rules(text)
    bases = []
    for sel, decls in all_rules:
        if OUTLINE_NONE.search(decls):
            for p in parts(sel):
                if p not in bases:
                    bases.append(p)
    ok, bad = [], []
    for base in bases:
        (ok if guarded(base, all_rules) else bad).append(base)
    return ok, bad


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else 'index.html'
    text = open(path, encoding='utf-8').read()
    ok, bad = audit(style_blocks(text))
    for base in ok:
        print('check-focus-rings: OK %s keeps a visible focus state' % base)
    for base in bad:
        print('check-focus-rings: NO %s removes the focus ring and nothing puts one back' % base)
    print('check-focus-rings: %d base selector(s) checked, %d without a replacement' % (len(ok) + len(bad), len(bad)))
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
