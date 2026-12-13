import { expect, test } from '@playwright/test';

const POI_BUILD_ID = 'fixture-adaf6e3033ae';
const DEEP_LINK = '/#map=15/51.048665/-115.360115';
const POI_TILE_PATTERN = new RegExp(`^/pois/${POI_BUILD_ID}/15/\\d+/\\d+\\.pbf$`);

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

test('opens the Grassi Knob popup and closes it on an empty click', async ({ page }) => {
  test.setTimeout(60000);

  const consoleErrors = [];
  const pageErrors = [];
  const failedResponses = [];
  const externalRequests = [];

  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });

  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  page.on('response', (response) => {
    if (response.status() >= 400) {
      failedResponses.push(`${response.status()} ${response.url()}`);
    }
  });

  page.on('request', (request) => {
    if (!isLocalRequest(request.url())) {
      externalRequests.push(request.url());
    }
  });

  await page.goto(DEEP_LINK);

  await expect(page.locator('body')).toHaveAttribute('data-map-ready', 'true', {
    timeout: 30000,
  });
  expect(await page.locator('body').getAttribute('data-map-error')).toBeNull();

  await expect(page.locator('#sources')).toHaveAttribute('data-sources-ready', 'true');

  // Contours are auto-enabled at the deep-link zoom. The committed DEM fixture is a
  // zoom-12 block that does not cover this point, so contour generation would ask for
  // missing DEM tiles. Uncheck the source so the failed-response assertion stays strict.
  const contours = page.locator('[data-source="contours"]');
  await expect(contours).toBeChecked();
  await contours.uncheck();
  await expect(contours).not.toBeChecked();

  const pois = page.locator('[data-source="pois"]');
  await expect(pois).toBeVisible();
  await expect(pois).toBeEnabled();
  await expect(page.locator('[aria-label="Outdoor POIs: available"]')).toBeVisible();
  await expect(pois).not.toBeChecked();

  const poiTileResponse = page.waitForResponse(
    (response) =>
      response.status() === 200 && POI_TILE_PATTERN.test(new URL(response.url()).pathname),
    { timeout: 30000 },
  );

  await pois.check();
  await expect(pois).toBeChecked();

  await poiTileResponse;

  const canvas = page.locator('canvas.maplibregl-canvas');
  const popup = page.locator('.maplibregl-popup');
  await expect(canvas).toBeVisible();

  // Rendering can lag behind the tile response, so click and poll for the popup
  // rather than relying on a single fixed wait.
  let popupVisible = false;
  for (let attempt = 0; attempt < 20 && !popupVisible; attempt += 1) {
    await canvas.click();
    popupVisible = await popup
      .waitFor({ state: 'visible', timeout: 750 })
      .then(() => true)
      .catch(() => false);
  }

  expect(popupVisible).toBe(true);

  const content = popup.locator('.maplibregl-popup-content');
  await expect(content.locator('strong')).toHaveText('Grassi Knob');
  await expect(content).toContainText('Viewpoint');
  await expect(content).toContainText('2,174 m');

  const closeButton = popup.locator('.maplibregl-popup-close-button');
  await expect(closeButton).toBeVisible();
  await expect(closeButton).toHaveText('×');

  // Click a point well away from the POI, the navigation control (top-left) and the
  // attribution (bottom-right) to dismiss the popup.
  const canvasBox = await canvas.boundingBox();
  expect(canvasBox).not.toBeNull();
  await page.mouse.click(canvasBox.x + 120, canvasBox.y + canvasBox.height - 120);

  await expect(popup).toHaveCount(0);

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(failedResponses).toEqual([]);
  expect(externalRequests).toEqual([]);
});
