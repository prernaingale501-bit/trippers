const wikipediaApi = 'https://en.wikipedia.org/w/api.php';
const commonsApi = 'https://commons.wikimedia.org/w/api.php';

type WikiPage = {
  title: string;
  missing?: boolean;
  pageprops?: { disambiguation?: string };
  pageimage?: string;
  extract?: string;
  imageinfo?: {
    thumburl?: string;
    mime?: string;
    width?: number;
    extmetadata?: Record<string, { value: string }>;
  }[];
};

export type DestinationPhoto = {
  title: string;
  source: string;
  artist: string;
  license: string;
  licenseUrl?: string;
};

export type DestinationDetails = {
  overview?: string;
  places: string[];
};

async function sightseeing(name: string, signal: AbortSignal) {
  const parse = async <T>(params: Record<string, string>) => {
    const url = new URL('https://en.wikivoyage.org/w/api.php');
    url.search = new URLSearchParams({
      action: 'parse', origin: '*', format: 'json', formatversion: '2',
      page: name, redirects: '1', ...params,
    }).toString();
    const response = await fetch(url, { signal });
    if (!response.ok) return undefined;
    const data = await response.json() as { parse?: T };
    return data.parse;
  };
  const article = await parse<{ sections: { index: string; line: string; toclevel: number }[] }>({ prop: 'sections' });
  const sections = article?.sections.filter((section) =>
    section.toclevel === 1 && /^(see|do|see and do)$/i.test(section.line),
  ) ?? [];
  const lists = await Promise.all(sections.map(async ({ index }) => {
    const section = await parse<{ text: string }>({ prop: 'text', section: index });
    const template = document.createElement('template');
    template.innerHTML = section?.text ?? '';
    return Array.from(template.content.querySelectorAll('.listing-name'), (item) =>
      item.textContent?.trim() ?? '',
    ).filter(Boolean);
  }));
  return [...new Set(lists.flat())].slice(0, 10);
}

export async function getDestinationDetails(name: string, signal: AbortSignal): Promise<DestinationDetails> {
  const [page] = await queryWiki({
    titles: name, redirects: '1', prop: 'extracts|pageprops',
    exintro: '1', explaintext: '1', exsentences: '3',
  }, signal);
  if (!page || page.missing || page.pageprops?.disambiguation !== undefined) return { places: [] };
  const places = await sightseeing(page.title, signal).catch(() => []);
  return { overview: page.extract?.trim(), places };
}

async function queryWiki(params: Record<string, string>, signal: AbortSignal, endpoint = wikipediaApi) {
  const url = new URL(endpoint);
  url.search = new URLSearchParams({
    action: 'query', origin: '*', format: 'json', formatversion: '2', ...params,
  }).toString();
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('The photo source is unavailable.');
  const data = await response.json() as { error?: unknown; query?: { pages?: WikiPage[] } };
  if (data.error) throw new Error('The photo source is unavailable.');
  return data.query?.pages ?? [];
}

function plainText(html?: string) {
  const template = document.createElement('template');
  template.innerHTML = html ?? '';
  return template.content.textContent?.trim() ?? '';
}

export async function getDestinationPhotos(name: string, signal: AbortSignal) {
  const [page] = await queryWiki({
    titles: name, redirects: '1', prop: 'pageimages|pageprops',
    piprop: 'name', pilicense: 'free',
  }, signal);
  if (!page || page.missing || page.pageprops?.disambiguation !== undefined) return [];

  const imageParams = {
    prop: 'imageinfo',
    iiprop: 'url|mime|size|extmetadata',
    iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl',
    iiurlwidth: '1000',
  };
  const [articleFiles, categoryFiles] = await Promise.all([
    queryWiki({ ...imageParams, titles: page.title, generator: 'images', gimlimit: '45' }, signal),
    queryWiki({
      ...imageParams,
      generator: 'categorymembers',
      gcmtitle: `Category:${page.title}`,
      gcmtype: 'file',
      gcmlimit: '25',
    }, signal, commonsApi).catch(() => []),
  ]);
  const files = [...new Map([...categoryFiles, ...articleFiles].map((file) => [file.title, file])).values()];
  const photos = files.flatMap((file) => {
    const image = file.imageinfo?.[0];
    const source = image?.thumburl;
    if (!source?.startsWith('https://upload.wikimedia.org/') || !image ||
        !/^(image\/jpeg|image\/webp)$/.test(image.mime ?? '') || (image.width ?? 0) < 500) return [];
    const metadata = image.extmetadata;
    const license = plainText(metadata?.LicenseShortName?.value);
    if (!/^(CC BY(?:-SA)?(?:\s|$)|CC0\b|Public domain\b)/i.test(license)) return [];
    const rawLicenseUrl = metadata?.LicenseUrl?.value;
    return [{
      title: file.title.replace(/^File:/, ''),
      source,
      artist: plainText(metadata?.Artist?.value),
      license,
      licenseUrl: rawLicenseUrl?.startsWith('https://creativecommons.org/') ? rawLicenseUrl : undefined,
    }];
  });
  const leadIndex = photos.findIndex((photo) => photo.title === page.pageimage?.replaceAll('_', ' '));
  if (leadIndex > 0) photos.unshift(...photos.splice(leadIndex, 1));
  return photos.slice(0, 8);
}
