#!/usr/bin/env node

/**
 * Screenshot Capture Script
 * 
 * Captures full-page screenshots of the Fabric Mirroring Monitor dashboard.
 * - Opens the live GitHub Pages dashboard
 * - Reads sidebar navigation to identify all pages
 * - Navigates through each page
 * - Waits for charts to render
 * - Saves screenshots to docs/assets/
 */

import { chromium } from 'playwright';
import { mkdir } from 'fs/promises';
import { join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = import.meta.url.split('/').slice(0, -1).join('/').replace('file://', '');
const DASHBOARD_URL = 'https://minhphan0302.github.io/fabric-mirroring-monitor/';
const SCREENSHOTS_DIR = join(__dirname, '..', 'docs', 'assets');
const VIEWPORT_WIDTH = 1600;
const VIEWPORT_HEIGHT = 1000;

// Chart rendering selectors - wait for these to appear/update
const CHART_SELECTORS = [
  '[class*="recharts"]',
  'svg[class*="recharts"]',
  'canvas',
];

// Timeout for waiting (ms)
const WAIT_TIMEOUT = 10000;

/**
 * Wait for charts to finish rendering
 */
async function waitForChartsToRender(page) {
  try {
    // Wait for any chart container to be present and stable
    await Promise.race([
      page.waitForSelector('[class*="recharts-wrapper"]', { timeout: WAIT_TIMEOUT }).catch(() => null),
      page.waitForTimeout(2000),
    ]);

    // Wait for navigation to complete and DOM to stabilize
    await page.waitForLoadState('domcontentloaded');
    
    // Additional wait for content to render
    await page.waitForTimeout(1500);
  } catch (e) {
    // Non-fatal - proceed with screenshot
    console.log('  Chart wait timed out (acceptable, proceeding with screenshot)');
  }
}

/**
 * Extract page name from sidebar link text
 */
function getPageName(linkText) {
  return linkText
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

/**
 * Capture a screenshot
 */
async function captureScreenshot(page, pageName) {
  const filename = `${pageName}.png`;
  const filepath = join(SCREENSHOTS_DIR, filename);
  
  await page.screenshot({ path: filepath, fullPage: true });
  console.log(`  ✓ Captured: ${filename}`);
  
  return filepath;
}

/**
 * Main function
 */
async function main() {
  console.log('🎬 Fabric Mirroring Monitor - Screenshot Capture');
  console.log(`📍 Dashboard URL: ${DASHBOARD_URL}`);
  console.log(`📁 Output directory: ${SCREENSHOTS_DIR}`);
  console.log(`📐 Viewport: ${VIEWPORT_WIDTH}x${VIEWPORT_HEIGHT}\n`);

  let browser;
  try {
    // Create output directory
    console.log('📁 Creating output directory...');
    await mkdir(SCREENSHOTS_DIR, { recursive: true });

    // Launch browser
    console.log('🌐 Launching Chromium (headless)...');
    browser = await chromium.launch({
      headless: true,
    });

    // Create context with consistent viewport
    const context = await browser.newContext({
      viewport: { width: VIEWPORT_WIDTH, height: VIEWPORT_HEIGHT },
    });

    const page = await context.newPage();

    // Navigate to dashboard
    console.log(`📌 Opening dashboard: ${DASHBOARD_URL}`);
    await page.goto(DASHBOARD_URL, { waitUntil: 'domcontentloaded' });
    
    // Wait for initial content to load
    await waitForChartsToRender(page);

    // Extract sidebar navigation links
    console.log('\n📋 Reading sidebar navigation...');
    const navLinks = await page.locator('a[href*="#/"], button:has-text("Overview"), button:has-text("Replication"), button:has-text("Error"), button:has-text("Remediation"), button:has-text("Batch"), button:has-text("Explorer")').all();
    
    console.log(`Found ${navLinks.length} navigation items\n`);

    // Track visited pages to avoid duplicates
    const visitedPages = new Set();
    const screenshots = [];

    // Iterate through each navigation link
    for (let i = 0; i < navLinks.length; i++) {
      try {
        const link = navLinks[i];
        const href = await link.getAttribute('href');
        const text = await link.textContent();
        const pageName = getPageName(text);

        // Skip if already visited
        if (visitedPages.has(pageName)) {
          console.log(`⊘ Skipping duplicate: ${text}`);
          continue;
        }

        visitedPages.add(pageName);

        console.log(`\n📄 Page ${i + 1}: ${text}`);
        console.log(`   URL: ${href || 'sidebar navigation'}`);

        // Click the link
        await link.click();

        // Wait for page content and charts to render
        await waitForChartsToRender(page);

        // Capture screenshot
        const filepath = await captureScreenshot(page, pageName);
        screenshots.push({ pageName, text, filepath });

      } catch (error) {
        console.error(`  ✗ Error processing navigation item ${i}: ${error.message}`);
      }
    }

    // If only found sidebar items, also try common page routes directly
    if (screenshots.length < 3) {
      console.log('\n🔄 Attempting to navigate to common pages...');
      const commonPages = [
        { name: 'operations-overview', path: '#/overview', label: 'Operations Overview' },
        { name: 'replication-monitoring', path: '#/replication', label: 'Replication Monitoring' },
        { name: 'error-analysis', path: '#/errors', label: 'Error Analysis' },
        { name: 'remediation-center', path: '#/remediation', label: 'Remediation Center' },
        { name: 'batch-performance', path: '#/batch', label: 'Batch Performance' },
        { name: 'table-explorer', path: '#/tables', label: 'Table Explorer' },
      ];

      for (const page_config of commonPages) {
        if (visitedPages.has(page_config.name)) {
          continue;
        }

        try {
          console.log(`\n📄 ${page_config.label}`);
          console.log(`   URL: ${page_config.path}`);

          await page.goto(`${DASHBOARD_URL}${page_config.path}`, { waitUntil: 'domcontentloaded' });
          await waitForChartsToRender(page);

          const filepath = await captureScreenshot(page, page_config.name);
          screenshots.push({ pageName: page_config.name, text: page_config.label, filepath });
          visitedPages.add(page_config.name);
        } catch (error) {
          console.log(`   ⊘ Page not found or error: ${error.message}`);
        }
      }
    }

    // Close browser
    await context.close();
    await browser.close();

    // Summary
    console.log('\n' + '='.repeat(60));
    console.log('✅ Screenshot Capture Complete');
    console.log(`📊 Total screenshots: ${screenshots.length}`);
    console.log(`📁 Saved to: ${SCREENSHOTS_DIR}`);
    console.log('='.repeat(60));
    
    if (screenshots.length > 0) {
      console.log('\n📸 Captured Pages:');
      screenshots.forEach((s, idx) => {
        console.log(`  ${idx + 1}. ${s.text} → ${s.pageName}.png`);
      });
    } else {
      console.warn('\n⚠️  No screenshots captured. Check dashboard URL and navigation selectors.');
      process.exit(1);
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
    if (browser) {
      await browser.close();
    }
    process.exit(1);
  }
}

// Run script
main();
