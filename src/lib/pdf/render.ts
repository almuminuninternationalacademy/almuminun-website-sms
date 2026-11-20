import puppeteer from "puppeteer-core";
import fs from "fs";

export async function getBrowserExecutablePath(): Promise<string> {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) {
    return process.env.PUPPETEER_EXECUTABLE_PATH;
  }

  // Vercel / AWS Lambda environment
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    try {
      const chromium = (await import("@sparticuz/chromium")).default;
      return await chromium.executablePath();
    } catch {
      // Continue to fallback checks
    }
  }

  // Local development fallbacks (Windows / Linux / macOS)
  const localCandidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ];

  for (const candidate of localCandidates) {
    if (fs.existsSync(/*turbopackIgnore: true*/ candidate)) {
      return candidate;
    }
  }

  // Fallback to @sparticuz/chromium if installed
  try {
    const chromium = (await import("@sparticuz/chromium")).default;
    const path = await chromium.executablePath();
    if (path && fs.existsSync(path)) {
      return path;
    }
  } catch {
    // Continue
  }

  throw new Error("No compatible Chrome or Chromium binary found for server-side PDF generation.");
}

export interface RenderPdfOptions {
  format?: "A4" | "letter";
  landscape?: boolean;
  margin?: {
    top?: string;
    bottom?: string;
    left?: string;
    right?: string;
  };
}

/**
 * Render raw HTML to a clean vector-sharp PDF buffer using headless Chrome.
 */
export async function renderHtmlToPdf(
  html: string,
  options: RenderPdfOptions = {}
): Promise<Buffer> {
  const executablePath = await getBrowserExecutablePath();

  const isVercel = !!(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  let args = ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"];

  if (isVercel) {
    try {
      const chromium = (await import("@sparticuz/chromium")).default;
      args = chromium.args;
    } catch {
      // Use standard args
    }
  }

  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args,
  });

  try {
    const page = await browser.newPage();
    
    // Set viewport to standard A4 desktop dimension
    await page.setViewport({ width: 1200, height: 1600, deviceScaleFactor: 2 });

    // Load HTML content without blocking indefinitely on external font CDNs
    await page.setContent(html, {
      waitUntil: "domcontentloaded",
      timeout: 15000,
    });

    // Give web fonts a brief window to settle, then proceed with fallbacks if slow/offline
    await Promise.race([
      page.evaluate(() => document.fonts?.ready).catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ]);

    const pdfUint8Array = await page.pdf({
      format: options.format ?? "A4",
      landscape: options.landscape ?? false,
      printBackground: true,
      margin: options.margin ?? {
        top: "10mm",
        bottom: "10mm",
        left: "10mm",
        right: "10mm",
      },
      preferCSSPageSize: true,
    });

    return Buffer.from(pdfUint8Array);
  } finally {
    await browser.close();
  }
}
