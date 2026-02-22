import { storage } from '../storage';

export interface UrlExtractionConfig {
  domain?: string | null;
  universities?: string | null;
  products?: string | null;
  fallbackUniversity?: string | null;
  fallbackProduct?: string | null;
}

export interface UrlExtractionResult {
  university: string;
  product: string;
}

const GENERIC_FALLBACK: UrlExtractionResult = {
  university: 'Any',
  product: 'All Product',
};

function buildPrompt(url: string, config: UrlExtractionConfig): string {
  const universityList = config.universities
    ? `\nValid universities (you MUST pick from this list exactly):\n${config.universities.trim()}`
    : '';

  const productList = config.products
    ? `\nValid products/courses (you MUST pick from this list exactly):\n${config.products.trim()}`
    : '';

  const fallbackUniversity = config.fallbackUniversity || 'Any';
  const fallbackProduct = config.fallbackProduct || 'All Product';

  return `Extract the university name and course/product name from this education website URL.

URL: ${url}
${universityList}
${productList}

Rules:
- Return ONLY valid JSON with two keys: "university" and "product"
- If the URL is a homepage, contact page, about page, or generic/pillar page with no specific university or product, return: {"university": "${fallbackUniversity}", "product": "${fallbackProduct}"}
- Do NOT invent values. Only use names from the valid lists above if provided.
- If you cannot determine the university, use "${fallbackUniversity}"
- If you cannot determine the product/course, use "${fallbackProduct}"

Return only JSON, no explanation:`;
}

function parseAiResponse(raw: string): { university: string; product: string } | null {
  try {
    const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    if (typeof parsed.university === 'string' && typeof parsed.product === 'string') {
      return { university: parsed.university.trim(), product: parsed.product.trim() };
    }
    return null;
  } catch {
    const match = raw.match(/"university"\s*:\s*"([^"]+)"[\s\S]*?"product"\s*:\s*"([^"]+)"/);
    if (match) {
      return { university: match[1].trim(), product: match[2].trim() };
    }
    return null;
  }
}

export async function extractProductFromUrl(
  url: string,
  businessAccountId: string,
  config: UrlExtractionConfig
): Promise<UrlExtractionResult> {
  const fallback: UrlExtractionResult = {
    university: config.fallbackUniversity || GENERIC_FALLBACK.university,
    product: config.fallbackProduct || GENERIC_FALLBACK.product,
  };

  if (!url) return fallback;

  if (config.domain) {
    try {
      const urlObj = new URL(url);
      if (!urlObj.hostname.includes(config.domain.replace(/^https?:\/\//, '').replace(/\/$/, ''))) {
        console.log(`[URL Extraction] URL domain mismatch — skipping extraction for: ${url}`);
        return fallback;
      }
    } catch {
      console.warn(`[URL Extraction] Invalid URL, using fallback: ${url}`);
      return fallback;
    }
  }

  try {
    const cached = await storage.getUrlExtraction(url, businessAccountId);
    if (cached) {
      console.log(`[URL Extraction] Cache HIT for: ${url} → university="${cached.university}" product="${cached.product}"`);
      return {
        university: cached.university || fallback.university,
        product: cached.product || fallback.product,
      };
    }
  } catch (err) {
    console.error('[URL Extraction] Cache lookup error:', err);
  }

  console.log(`[URL Extraction] Cache MISS — calling AI for: ${url}`);

  try {
    const { llamaService } = await import('../llamaService');
    const prompt = buildPrompt(url, config);
    const raw = await llamaService.generateSimpleResponse(prompt);

    if (!raw) {
      console.warn('[URL Extraction] AI returned empty response, using fallback');
      return fallback;
    }

    const parsed = parseAiResponse(raw);
    if (!parsed) {
      console.warn(`[URL Extraction] Could not parse AI response: "${raw}", using fallback`);
      return fallback;
    }

    console.log(`[URL Extraction] AI extracted: university="${parsed.university}" product="${parsed.product}"`);

    await storage.saveUrlExtraction(url, businessAccountId, parsed.university, parsed.product);

    return parsed;
  } catch (err) {
    console.error('[URL Extraction] AI call failed:', err);
    return fallback;
  }
}
