import asyncio

import nodriver as uc
from bs4 import BeautifulSoup
from curl_cffi.requests import AsyncSession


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
    html = await _scrape_fast(url)
    if html is None:
        html = await _scrape_stealth(url)

    return await _extract_text(html)
