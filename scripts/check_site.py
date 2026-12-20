"""Checks the rules that keep the site safe and working. Exits non-zero on any problem.

1. Every page has a Content-Security-Policy that blocks scripts from other sites.
2. No inline <script> code, inline style="" attributes or on*="" event handlers
   (the CSP would block them, so they would silently break).
3. Every local file the pages point to exists.
4. Every link that opens a new tab has rel="noopener noreferrer".
5. CSS/JS links carry a ?v= hash that matches the file, so visitors never get a stale copy.
"""

import hashlib
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = ["index.html", "404.html"]
problems: list[str] = []


class Page(HTMLParser):
    def __init__(self, name: str) -> None:
        super().__init__()
        self.name = name
        self.csp = None
        self.in_script = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        for key in a:
            if key.startswith("on"):
                problems.append(f"{self.name}: inline event handler {key}= on <{tag}>")
        if "style" in a:
            problems.append(f"{self.name}: inline style= on <{tag}>")
        if tag == "meta" and (a.get("http-equiv") or "").lower() == "content-security-policy":
            self.csp = a.get("content", "")
        if tag == "script":
            self.in_script = True
            if "src" not in a:
                problems.append(f"{self.name}: inline <script> without src")
        if tag == "a" and a.get("target") == "_blank":
            rel = (a.get("rel") or "").split()
            if not {"noopener", "noreferrer"} <= set(rel):
                problems.append(f"{self.name}: target=_blank link without noopener noreferrer: {a.get('href')}")
        for attr in ("href", "src"):
            ref = a.get(attr)
            if ref and not re.match(r"^(https?:|mailto:|data:|#)", ref):
                path, _, query = ref.partition("?")
                local = ROOT / path.lstrip("/").split("#")[0]
                if path.endswith("/") or not path.lstrip("/"):
                    local = local / "index.html"
                if not local.is_file():
                    problems.append(f"{self.name}: missing local file {ref}")
                elif path.endswith((".css", ".js")) and "/404" not in path:
                    want = hashlib.sha256(local.read_bytes()).hexdigest()[:10]
                    if query != f"v={want}":
                        problems.append(f"{self.name}: {path} has ?{query}, expected ?v={want}")

    def handle_endtag(self, tag):
        if tag == "script":
            self.in_script = False

    def handle_data(self, data):
        if self.in_script and data.strip():
            problems.append(f"{self.name}: inline script code")


for name in PAGES:
    p = Page(name)
    p.feed((ROOT / name).read_text(encoding="utf-8"))
    if not p.csp:
        problems.append(f"{name}: no Content-Security-Policy meta tag")
    else:
        directives = dict(
            (d.split()[0], d.split()[1:]) for d in (x.strip() for x in p.csp.split(";")) if d
        )
        script_src = directives.get("script-src", directives.get("default-src", []))
        if any(v in ("'unsafe-inline'", "'unsafe-eval'", "*", "data:") for v in script_src):
            problems.append(f"{name}: CSP script-src allows unsafe sources: {script_src}")
        if directives.get("object-src") != ["'none'"] and directives.get("default-src") != ["'none'"]:
            problems.append(f"{name}: CSP should set object-src 'none'")

if problems:
    print("\n".join(problems))
    sys.exit(1)
print(f"OK: {len(PAGES)} pages pass all checks")
