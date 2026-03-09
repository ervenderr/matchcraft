import asyncio
import ipaddress
import socket
from urllib.parse import urlparse

import nodriver as uc
from bs4 import BeautifulSoup
from curl_cffi.requests import AsyncSession

# Private/reserved IP ranges that should never be accessed via SSRF
_BLOCKED_NETWORKS = [
    ipaddress.ip_network("127.0.0.0/8"),
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.168.0.0/16"),
    ipaddress.ip_network("169.254.0.0/16"),  # link-local / cloud metadata
    ipaddress.ip_network("0.0.0.0/8"),
    ipaddress.ip_network("::1/128"),
    ipaddress.ip_network("fc00::/7"),
]


def validate_url(url: str) -> str:
    """Validate and sanitize a URL to prevent SSRF attacks."""
    parsed = urlparse(url)

    if parsed.scheme not in ("http", "https"):
        raise ValueError("Only http and https URLs are allowed")

    hostname = parsed.hostname
    if not hostname:
        raise ValueError("Invalid URL: no hostname")

    # Resolve hostname to check for private IPs
    try:
        resolved = socket.getaddrinfo(hostname, None, socket.AF_UNSPEC)
    except socket.gaierror:
        raise ValueError("Could not resolve hostname")

    for _, _, _, _, addr_tuple in resolved:
        addr = ipaddress.ip_address(addr_tuple[0])
        for network in _BLOCKED_NETWORKS:
            if addr in network:
                raise ValueError("URL points to a private/reserved address")

    return url


async def _extract_text(html: str) -> str:
    """Parse HTML and return clean text."""
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup.find_all(["script", "style", "nav", "footer", "header"]):
        tag.decompose()
    text = soup.get_text(separator="\n", strip=True)
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    cleaned = "\n".join(lines)[:6000]
    if len(cleaned.strip()) < 100:
        raise ValueError("Page returned too little text content")
    return cleaned


async def _scrape_fast(url: str) -> str | None:
    """Try curl_cffi first -- fast, works for most sites."""
    try:
        async with AsyncSession() as session:
            resp = await session.get(
                url,
                impersonate="chrome",
                timeout=15,
                allow_redirects=True,
            )
            if resp.status_code == 403 or "captcha" in resp.text[:5000].lower():
                return None
            resp.raise_for_status()
            return resp.text
    except Exception:
        return None


async def _scrape_stealth(url: str) -> str:
    """Use nodriver (undetected Chrome) for sites that block bots."""
    browser = await uc.start(headless=False)
    try:
        page = await browser.get(url)
        await asyncio.sleep(6)
        html = await page.get_content()
    finally:
        browser.stop()
    return html


async def scrape_job_posting(url: str) -> str:
    """Scrape a job posting URL. Fast HTTP first, stealth browser fallback."""
    url = validate_url(url)
    html = await _scrape_fast(url)
    if html is None:
        html = await _scrape_stealth(url)

    return await _extract_text(html)
