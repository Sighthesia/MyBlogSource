"""Check Hugo output and report external script sources across blog pages."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse
import sys

root = Path(sys.argv[1] if len(sys.argv) > 1 else "public")
src = Path("static/moepcb")
out = root / "moepcb"
def files(d):
    return {p.relative_to(d):p.read_bytes() for p in d.rglob("*") if p.is_file()}

assert files(src) == files(out) and (out/"index.html").is_file()
assert 'href="/moepcb/"' in (root/"index.html").read_text()
hosts = set()
class Scripts(HTMLParser):
    def handle_starttag(self, tag, attrs):
        if tag != "script":
            return
        url = dict(attrs).get("src", "")
        target = urlparse(urljoin("https://sighthesia.github.io/moepcb/", url))
        if path.is_relative_to(out):
            assert url and not url.startswith(("/", "http")) and target.path.startswith("/moepcb/")
            assert (root / target.path.lstrip("/")).is_file()
        if target.hostname != "sighthesia.github.io":
            hosts.add(target.hostname)
            assert not path.is_relative_to(out)

for path in root.rglob("*.html"):
    Scripts().feed(path.read_text())
print("MoePCB files:", len(files(out)), "Blog external script hosts:", sorted(hosts))
