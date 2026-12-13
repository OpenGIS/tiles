import { expect, test } from '@playwright/test';

function isLocalRequest(rawUrl) {
  let url;

  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }

  if (url.protocol === 'blob:' || url.protocol === 'data:') {
    return true;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return false;
  }

  return url.hostname === '127.0.0.1' || url.hostname === 'localhost';
}

function parseMapHash(hash) {
  const value = new URLSearchParams(hash.replace(/^#/, '')).get('map');

  if (!value) {
    return null;
  }

  const [zoom, lat, lng] = value.split('/').slice(0, 3).map(Number);

  if ([zoom, lat, lng].some((value) => !Number.isFinite(value))) {
    return null;
  }

  return { zoom, lat, lng };
}

test('renders the offline basemap harness', async ({ page }, testInfo) => {
  const consoleErrors = [];
  const pageErrors = [];
  const failedResponses = [];
  const externalRequests = [];
  const contourTileResponses = [];

  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });

  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  page.on('response', (response) => {
    const { pathname } = new URL(response.url());

    if (/^\/contours\/\d+\/\d+\/\d+\.pbf$/.test(pathname)) {
      contourTileResponses.push({
        status: response.status(),
        length: Number(response.headers()['content-length'] ?? 0),
      });
    }

    if (response.status() >= 400) {
      failedResponses.push(`${response.status()} ${response.url()}`);
    }
  });

  page.on('request', (request) => {
    if (!isLocalRequest(request.url())) {
      externalRequests.push(request.url());
    }
  });

  await page.goto('/');

  await expect(page.locator('body')).toHaveAttribute('data-map-ready', 'true', {
    timeout: 30000,
  });
  expect(await page.locator('body').getAttribute('data-map-error')).toBeNull();

  await expect(page.locator('#sources')).toHaveAttribute('data-sources-ready', 'true');

  await expect(page.locator('[data-source="pois"]')).toBeVisible();
  await expect(page.locator('[data-source="routes"]')).toBeVisible();
  await expect(page.locator('[data-source="paths"]')).toBeVisible();
  await expect(page.locator('[data-source="contours"]')).toBeVisible();

  await expect(page.locator('[aria-label="Outdoor POIs: available"]')).toBeVisible();
  await expect(page.locator('[aria-label="Outdoor routes: unavailable"]')).toBeVisible();
  await expect(page.locator('[aria-label="Outdoor paths: unavailable"]')).toBeVisible();
  await expect(page.locator('[aria-label="Terrain contours: available"]')).toBeVisible();

  await expect(page.locator('[data-source="pois"]')).toBeEnabled();
  await expect(page.locator('[data-source="pois"]')).not.toBeChecked();
  await expect(page.locator('[data-source="routes"]')).toBeDisabled();
  await expect(page.locator('[data-source="paths"]')).toBeDisabled();
  await expect(page.locator('[data-source="contours"]')).toBeChecked();
  await expect(page.locator('[data-source="contours"]')).toBeEnabled();

  await expect(page.locator('body')).toHaveAttribute('data-contour-layer', 'true', {
    timeout: 30000,
  });

  await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible();

  const attribution = page.locator('.maplibregl-ctrl-attrib');
  await expect(attribution).toContainText('OpenFreeMap');
  await expect(attribution).toContainText('OpenStreetMap');
  await expect(attribution).toContainText('Mapterhorn');

  await page.waitForTimeout(1000);
  await page.screenshot({ path: testInfo.outputPath('harness.png'), fullPage: true });

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(failedResponses).toEqual([]);
  expect(externalRequests).toEqual([]);

  await expect
    .poll(
      () =>
        contourTileResponses.filter((response) => response.status === 200 && response.length > 0)
          .length,
      {
        message: 'expected at least one contour tile to load',
        timeout: 20000,
      },
    )
    .toBeGreaterThan(0);
});

test('seeds the camera from a deep link and writes the hash back after moving', async ({
  page,
}) => {
  await page.goto('/#map=13/51.2/-115.4');

  await expect(page.locator('body')).toHaveAttribute('data-map-ready', 'true', {
    timeout: 30000,
  });

  await page.locator('canvas.maplibregl-canvas').hover();
  await page.mouse.wheel(0, -300);

  await expect
    .poll(
      async () => {
        const camera = parseMapHash(await page.evaluate(() => window.location.hash));
        return camera?.zoom ?? 0;
      },
      {
        message: 'expected the hash to reflect a zoomed-in camera',
        timeout: 10000,
      },
    )
    .toBeGreaterThan(13);

  const camera = parseMapHash(await page.evaluate(() => window.location.hash));

  expect(camera).not.toBeNull();
  expect(Math.abs(camera.lat - 51.2)).toBeLessThan(0.05);
  expect(Math.abs(camera.lng - -115.4)).toBeLessThan(0.05);
});

test('moves the camera when the hash changes at runtime', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('body')).toHaveAttribute('data-map-ready', 'true', {
    timeout: 30000,
  });

  await page.evaluate(() => {
    window.location.hash = '#map=10/50.9/-114.9';
  });

  await expect
    .poll(
      async () => {
        const camera = parseMapHash(await page.evaluate(() => window.location.hash));

        if (!camera) {
          return false;
        }

        return (
          Math.abs(camera.zoom - 10) < 0.05 &&
          Math.abs(camera.lat - 50.9) < 0.05 &&
          Math.abs(camera.lng - -114.9) < 0.05
        );
      },
      {
        message: 'expected the camera to jump to and write back the new hash',
        timeout: 10000,
      },
    )
    .toBe(true);
});
