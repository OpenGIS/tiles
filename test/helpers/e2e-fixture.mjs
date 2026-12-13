import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const helpersDir = path.dirname(fileURLToPath(import.meta.url));

export const repoRoot = path.resolve(helpersDir, '..', '..');
export const fixturePath = path.join(repoRoot, 'test', 'fixtures', 'pois.pmtiles');
export const outputDir = path.join(repoRoot, 'tmp', 'e2e-pois', 'pois');

export async function provisionE2eFixture() {
  const digest = createHash('sha256')
    .update(await readFile(fixturePath))
    .digest('hex');
  const buildId = `fixture-${digest.slice(0, 12)}`;

  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });

  await copyFile(fixturePath, path.join(outputDir, 'current.pmtiles'));
  await writeFile(path.join(outputDir, 'current.json'), JSON.stringify({ buildId }), 'utf8');

  return { outputDir, buildId };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { outputDir: provisioned, buildId } = await provisionE2eFixture();
  console.log(`Provisioned ${provisioned} (build ${buildId})`);
}
