#!/usr/bin/env python3
"""Lightweight repository checks for the Tapé Créer static site and PHP endpoint."""

from __future__ import annotations

import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE_FILES = (
    ROOT / "site" / "index.html",
    ROOT / "site" / "assets" / "styles.css",
    ROOT / "site" / "assets" / "app.js",
    ROOT / "api" / "contact.php",
)
SCANNABLE_SUFFIXES = {".html", ".css", ".js", ".php", ".py", ".svg", ".yml", ".yaml", ".md"}

SECRET_PATTERNS = {
    "private key": re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
    "GitHub token": re.compile(r"\bgh[pousr]_[A-Za-z0-9_]{20,}\b"),
    "AWS access key": re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    "credential assignment": re.compile(
        r"(?i)\b(?:api[_-]?key|secret|password|token)\s*[:=]\s*['\"][^'\"]{12,}['\"]"
    ),
}


def fail(message: str) -> None:
    print(f"FAIL: {message}", file=sys.stderr)
    raise SystemExit(1)


def scan_source() -> None:
    missing = [path.relative_to(ROOT) for path in SOURCE_FILES if not path.is_file()]
    if missing:
        fail(f"missing expected file(s): {', '.join(map(str, missing))}")

    findings: list[str] = []
    for path in ROOT.rglob("*"):
        if not path.is_file() or path.suffix not in SCANNABLE_SUFFIXES:
            continue
        content = path.read_text(encoding="utf-8")
        for label, pattern in SECRET_PATTERNS.items():
            if pattern.search(content):
                findings.append(f"{path.relative_to(ROOT)}: possible {label}")
    if findings:
        fail("; ".join(findings))

    for path in ROOT.rglob("*.svg"):
        try:
            root = ET.parse(path).getroot()
        except ET.ParseError as error:
            fail(f"{path.relative_to(ROOT)} is not valid SVG/XML: {error}")
        if root.tag.rsplit("}", 1)[-1] != "svg":
            fail(f"{path.relative_to(ROOT)} does not have an SVG root element")
        for node in root.iter():
            tag = node.tag.rsplit("}", 1)[-1].lower()
            if tag in {"script", "foreignobject"}:
                fail(f"{path.relative_to(ROOT)} contains an executable SVG/HTML element")
            for name, value in node.attrib.items():
                local_name = name.rsplit("}", 1)[-1].lower()
                if local_name.startswith("on"):
                    fail(f"{path.relative_to(ROOT)} contains an SVG event handler")
                if local_name == "href" and not (
                    value.startswith("#") or value.startswith("data:image/png;base64,")
                ):
                    fail(f"{path.relative_to(ROOT)} contains an external or unsupported SVG reference")
                if re.search(r"url\(\s*['\"]?(?:https?:|//|javascript:)", value, re.IGNORECASE):
                    fail(f"{path.relative_to(ROOT)} contains an external SVG style reference")
            if re.search(r"url\(\s*['\"]?(?:https?:|//|javascript:)", node.text or "", re.IGNORECASE):
                fail(f"{path.relative_to(ROOT)} contains an external SVG style reference")

    php = (ROOT / "api" / "contact.php").read_text(encoding="utf-8")
    required_php_guards = {
        "strict origin allowlist": "in_array($origin, $allowedOrigins, true)",
        "HTTPS requirement": "La connexion sécurisée HTTPS est requise.",
        "JSON content type": "application/json",
        "request size limit": "MAX_BODY_BYTES",
        "honeypot": "$honeypot !== ''",
        "server-side email validation": "FILTER_VALIDATE_EMAIL",
        "rate limiting": "consume_rate_limit(",
    }
    for description, marker in required_php_guards.items():
        if marker not in php:
            fail(f"PHP endpoint is missing {description}")

    html = (ROOT / "site" / "index.html").read_text(encoding="utf-8")
    for section in ("accueil", "services", "contact"):
        if f'id="{section}"' not in html:
            fail(f"HTML is missing the {section} section")
    if 'data-contact-endpoint=""' not in html:
        fail("contact endpoint should remain a public, replaceable configuration value")
    print("PASS: source files, section links, security guards, and secret-pattern scan")


def audit_manifests() -> None:
    manifests = {
        "composer.lock": ["composer", "audit", "--no-interaction"],
        "package-lock.json": ["npm", "audit", "--omit=dev", "--audit-level=moderate"],
    }
    found = False
    for manifest, command in manifests.items():
        if not (ROOT / manifest).is_file():
            continue
        found = True
        try:
            result = subprocess.run(
                command,
                cwd=ROOT,
                check=False,
                text=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
            )
        except FileNotFoundError:
            fail(f"{manifest} exists, but {command[0]} is not installed")
        if result.returncode:
            print(result.stdout, file=sys.stderr)
            fail(f"dependency audit failed for {manifest}")
        print(f"PASS: dependency audit for {manifest}")

    for manifest in ROOT.glob("requirements*.txt"):
        dependencies = [
            line.strip()
            for line in manifest.read_text(encoding="utf-8").splitlines()
            if line.strip() and not line.lstrip().startswith("#")
        ]
        if not dependencies:
            continue
        found = True
        command = [sys.executable, "-m", "pip_audit", "-r", str(manifest)]
        try:
            result = subprocess.run(
                command,
                cwd=ROOT,
                check=False,
                text=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
            )
        except FileNotFoundError:
            fail(f"{manifest.name} exists, but Python is not installed")
        if result.returncode:
            print(result.stdout, file=sys.stderr)
            fail(f"Python dependency audit failed for {manifest.name}; install pip-audit and retry")
        print(f"PASS: Python dependency audit for {manifest.name}")

    if not found:
        print("PASS: no third-party runtime dependencies are declared")


def check_php_syntax() -> None:
    try:
        result = subprocess.run(
            ["php", "-l", str(ROOT / "api" / "contact.php")],
            check=False,
            text=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
        )
    except FileNotFoundError:
        print("SKIP: PHP CLI is not installed; run php -l api/contact.php before deployment")
        return
    if result.returncode:
        print(result.stdout, file=sys.stderr)
        fail("PHP syntax check failed")
    print("PASS: PHP syntax")


if __name__ == "__main__":
    scan_source()
    audit_manifests()
    check_php_syntax()
