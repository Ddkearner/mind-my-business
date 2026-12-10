import fs from 'node:fs';
import path from 'node:path';

export interface AtlasSubClass {
  heading: string;
  items: string[];
}

export interface AtlasSector {
  index: number;
  title: string;
  subClasses: AtlasSubClass[];
  rawText: string;
  itemCount: number;
}

let cachedSectors: AtlasSector[] | null = null;

function resolveAtlasPath(): string {
  const cwd = process.cwd();
  const candidates = [
    path.resolve(cwd, 'public', 'assets', 'aistudio', 'full_thali_7870c79d.md'),
    path.resolve(cwd, 'dist', 'assets', 'aistudio', 'full_thali_7870c79d.md'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error('full_thali atlas file could not be found on the server.');
}

export function loadFullThaliAtlas(): AtlasSector[] {
  if (cachedSectors) {
    return cachedSectors;
  }

  const filePath = resolveAtlasPath();
  const content = fs.readFileSync(filePath, 'utf-8').replace(/\r\n/g, '\n');
  const lines = content.split('\n');

  const sectors: AtlasSector[] = [];
  let currentSector: {
    index: number;
    title: string;
    subClasses: AtlasSubClass[];
    rawLines: string[];
  } | null = null;
  let currentHeading: string | null = null;

  const commitSector = () => {
    if (!currentSector) return;
    const itemCount = currentSector.subClasses.reduce(
      (sum, sc) => sum + sc.items.length,
      0
    );
    sectors.push({
      index: currentSector.index,
      title: currentSector.title,
      subClasses: currentSector.subClasses,
      rawText: currentSector.rawLines.join('\n').trim(),
      itemCount,
    });
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const sectorMatch = /^##\s+(\d+)\.\s+(.+)$/.exec(trimmed);
    if (sectorMatch) {
      commitSector();
      currentSector = {
        index: Number(sectorMatch[1]),
        title: sectorMatch[2].trim(),
        subClasses: [],
        rawLines: [trimmed],
      };
      currentHeading = null;
      continue;
    }

    if (!currentSector) continue;
    if (!trimmed) continue;

    currentSector.rawLines.push(trimmed);

    const headingMatch = /^\*\*(.+?):?\*\*$/.exec(trimmed);
    if (headingMatch) {
      currentHeading = headingMatch[1].replace(/:$/, '').trim();
      currentSector.subClasses.push({
        heading: currentHeading,
        items: [],
      });
      continue;
    }

    const items = trimmed
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    if (items.length > 0) {
      if (currentSector.subClasses.length === 0) {
        currentSector.subClasses.push({
          heading: currentSector.title,
          items,
        });
      } else {
        const last =
          currentSector.subClasses[currentSector.subClasses.length - 1];
        last.items.push(...items);
      }
    }
  }

  commitSector();

  sectors.sort((a, b) => a.index - b.index);
  cachedSectors = sectors;
  return sectors;
}

export function getAtlasSectorByIndex(sectorIndex: number): AtlasSector | null {
  const all = loadFullThaliAtlas();
  return all.find((sector) => sector.index === sectorIndex) ?? null;
}
