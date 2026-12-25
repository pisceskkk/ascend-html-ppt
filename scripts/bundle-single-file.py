#!/usr/bin/env python3
"""
Zero-dependency single-file HTML presentation bundler.
Inlines local CSS (<link rel="stylesheet"> + recursive @import url(...))
and embeds local image assets (<img src> and CSS url(...)) as base64 data URIs.
"""

import argparse
import base64
import mimetypes
import os
import re
import sys

MIME_MAP = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
}


def is_external_or_data(ref: str) -> bool:
    r = ref.strip().lower()
    return (
        not r
        or r.startswith("data:")
        or r.startswith("http://")
        or r.startswith("https://")
        or r.startswith("//")
        or r.startswith("#")
        or r.startswith("mailto:")
        or r.startswith("javascript:")
    )


def file_to_data_uri(file_path: str) -> str:
    ext = os.path.splitext(file_path)[1].lower()
    mime = MIME_MAP.get(ext) or mimetypes.guess_type(file_path)[0] or "application/octet-stream"
    with open(file_path, "rb") as f:
        b64 = base64.b64encode(f.read()).decode("ascii")
    return f"data:{mime};base64,{b64}"


def inline_css_file(css_path: str, seen: set) -> str:
    abs_path = os.path.abspath(css_path)
    if abs_path in seen:
        return ""
    seen.add(abs_path)

    base_dir = os.path.dirname(abs_path)
    with open(abs_path, "r", encoding="utf-8") as f:
        css = f.read()

    # Resolve @import url("...") or @import "..."
    import_re = re.compile(
        r'@import\s+(?:url\(\s*["\']?([^"\')]+)["\']?\s*\)|["\']([^"\']+)["\'])\s*;',
        re.IGNORECASE,
    )

    def repl_import(match: re.Match) -> str:
        ref = (match.group(1) or match.group(2) or "").strip()
        if is_external_or_data(ref):
            return match.group(0)
        target = os.path.normpath(os.path.join(base_dir, ref))
        if not os.path.isfile(target):
            raise FileNotFoundError(f"Missing imported CSS: {target} (from {abs_path})")
        return inline_css_file(target, seen)

    css = import_re.sub(repl_import, css)

    # Resolve url(...) assets inside CSS
    url_re = re.compile(r'url\(\s*["\']?([^"\')]+)["\']?\s*\)', re.IGNORECASE)

    def repl_url(match: re.Match) -> str:
        ref = match.group(1).strip()
        if is_external_or_data(ref):
            return match.group(0)
        clean_ref = ref.split("?", 1)[0].split("#", 1)[0]
        target = os.path.normpath(os.path.join(base_dir, clean_ref))
        if not os.path.isfile(target):
            raise FileNotFoundError(f"Missing CSS asset: {target} (from {abs_path})")
        return f'url("{file_to_data_uri(target)}")'

    css = url_re.sub(repl_url, css)
    return css


def bundle_html(input_path: str, output_path: str, strip_relative_nav: bool = True) -> dict:
    abs_in = os.path.abspath(input_path)
    base_dir = os.path.dirname(abs_in)
    with open(abs_in, "r", encoding="utf-8") as f:
        html = f.read()

    stats = {"css_inlined": 0, "images_embedded": 0}
    seen_css = set()

    # 1. Inline <link rel="stylesheet" href="...">
    link_re = re.compile(
        r'<link\b[^>]*rel=["\']stylesheet["\'][^>]*href=["\']([^"\']+)["\'][^>]*/?>'
        r'|<link\b[^>]*href=["\']([^"\']+)["\'][^>]*rel=["\']stylesheet["\'][^>]*/?>',
        re.IGNORECASE,
    )

    def repl_link(match: re.Match) -> str:
        href = (match.group(1) or match.group(2) or "").strip()
        if is_external_or_data(href):
            return match.group(0)
        target = os.path.normpath(os.path.join(base_dir, href))
        if not os.path.isfile(target):
            raise FileNotFoundError(f"Missing stylesheet: {target}")
        css_text = inline_css_file(target, seen_css)
        stats["css_inlined"] += 1
        return f"<style>\n/* Inlined from {href} */\n{css_text}\n</style>"

    html = link_re.sub(repl_link, html)

    # 2. Inline url(...) inside existing <style> blocks
    style_re = re.compile(r'(<style\b[^>]*>)(.*?)(</style>)', re.IGNORECASE | re.DOTALL)
    url_re = re.compile(r'url\(\s*["\']?([^"\')]+)["\']?\s*\)', re.IGNORECASE)

    def repl_style_block(match: re.Match) -> str:
        open_tag, body, close_tag = match.group(1), match.group(2), match.group(3)

        def repl_inline_url(m: re.Match) -> str:
            ref = m.group(1).strip()
            if is_external_or_data(ref):
                return m.group(0)
            clean_ref = ref.split("?", 1)[0].split("#", 1)[0]
            target = os.path.normpath(os.path.join(base_dir, clean_ref))
            if not os.path.isfile(target):
                raise FileNotFoundError(f"Missing inline CSS asset: {target}")
            stats["images_embedded"] += 1
            return f'url("{file_to_data_uri(target)}")'

        return open_tag + url_re.sub(repl_inline_url, body) + close_tag

    html = style_re.sub(repl_style_block, html)

    # 3. Embed local <img src="...">
    img_re = re.compile(r'(<img\b[^>]*\bsrc=["\'])([^"\']+)(["\'][^>]*>)', re.IGNORECASE)
    data_cache = {}

    def repl_img(match: re.Match) -> str:
        prefix, src, suffix = match.group(1), match.group(2).strip(), match.group(3)
        if is_external_or_data(src):
            return match.group(0)
        clean_src = src.split("?", 1)[0].split("#", 1)[0]
        target = os.path.normpath(os.path.join(base_dir, clean_src))
        if not os.path.isfile(target):
            raise FileNotFoundError(f"Missing image asset: {target}")
        if target not in data_cache:
            data_cache[target] = file_to_data_uri(target)
        stats["images_embedded"] += 1
        return f"{prefix}{data_cache[target]}{suffix}"

    html = img_re.sub(repl_img, html)

    # 4. Strip relative hub navigation links in standalone bundle so zero relative hrefs remain
    if strip_relative_nav:
        html = re.sub(
            r'\s*<a\b[^>]*class=["\'][^"\']*hud-link[^"\']*["\'][^>]*href=["\']\.\.?/[^"\']*["\'][^>]*>.*?</a>',
            "",
            html,
            flags=re.IGNORECASE | re.DOTALL,
        )

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(html)

    # Self-contained audit
    unresolved = []
    for attr_m in re.finditer(r'\b(?:src|href)=["\']([^"\']+)["\']', html, re.IGNORECASE):
        val = attr_m.group(1)
        if not is_external_or_data(val):
            unresolved.append(val)
    for url_m in url_re.finditer(html):
        val = url_m.group(1)
        if not is_external_or_data(val):
            unresolved.append(val)

    stats["output_bytes"] = os.path.getsize(output_path)
    stats["unresolved"] = unresolved
    return stats


def main() -> int:
    parser = argparse.ArgumentParser(description="Bundle an HTML presentation into a single self-contained file.")
    parser.add_argument("input", help="Path to source HTML file")
    parser.add_argument("-o", "--output", help="Path to output standalone HTML file")
    parser.add_argument("--keep-nav", action="store_true", help="Keep relative HUD navigation links")
    args = parser.parse_args()

    out_path = args.output
    if not out_path:
        root, ext = os.path.splitext(args.input)
        out_path = f"{root}.standalone{ext or '.html'}"

    stats = bundle_html(args.input, out_path, strip_relative_nav=not args.keep_nav)
    print(
        f"Bundled {args.input} -> {out_path} "
        f"({stats['output_bytes']:,} bytes, {stats['css_inlined']} stylesheet(s), "
        f"{stats['images_embedded']} image refs embedded, "
        f"{len(stats['unresolved'])} unresolved local refs)"
    )
    if stats["unresolved"]:
        print("WARNING: Unresolved local references:", stats["unresolved"], file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
