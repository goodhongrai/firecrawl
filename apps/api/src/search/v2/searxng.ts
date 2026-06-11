import axios from "axios";
import { config } from "../../config";
import { SearchV2Response, WebSearchResult } from "../../lib/entities";
import { logger } from "../../lib/logger";

interface SearchOptions {
  tbs?: string;
  filter?: string;
  lang?: string;
  country?: string;
  location?: string;
  num_results: number;
  page?: number;
}

// SearXNG filters results by `language`. When the query is written in a
// non-Latin script, an English default silently returns zero hits — so infer
// the language from the query's script instead.
function detectLanguageFromQueryScript(q: string): string | undefined {
  if (/[가-힯ᄀ-ᇿ㄰-㆏]/.test(q)) return "ko";
  if (/[぀-ゟ゠-ヿ]/.test(q)) return "ja";
  if (/[一-鿿]/.test(q)) return "zh";
  if (/[Ѐ-ӿ]/.test(q)) return "ru";
  if (/[؀-ۿ]/.test(q)) return "ar";
  if (/[֐-׿]/.test(q)) return "he";
  if (/[฀-๿]/.test(q)) return "th";
  return undefined;
}

export async function searxng_search(
  q: string,
  options: SearchOptions,
): Promise<SearchV2Response> {
  const resultsPerPage = 20;
  const requestedResults = Math.max(options.num_results, 0);
  const startPage = options.page ?? 1;

  const url = config.SEARXNG_ENDPOINT!;
  const cleanedUrl = url.endsWith("/") ? url.slice(0, -1) : url;
  const finalUrl = cleanedUrl + "/search";

  const detectedLang = detectLanguageFromQueryScript(q);
  const language = detectedLang ?? options.lang;

  const fetchPage = async (page: number): Promise<WebSearchResult[]> => {
    const params = {
      q: q,
      language,
      // gl: options.country, //not possible with SearXNG
      // location: options.location, //not possible with SearXNG
      // num: options.num_results, //not possible with SearXNG
      engines: config.SEARXNG_ENGINES ?? "",
      categories: config.SEARXNG_CATEGORIES ?? "",
      pageno: page,
      format: "json",
    };

    const response = await axios.get(finalUrl, {
      headers: {
        "Content-Type": "application/json",
      },
      params: params,
    });

    const data = response.data;

    if (data && Array.isArray(data.results)) {
      return data.results.map((a: any) => ({
        url: a.url,
        title: a.title,
        description: a.content,
      }));
    }

    return [];
  };

  try {
    if (requestedResults === 0) {
      return {};
    }

    const pagesToFetch = Math.max(
      1,
      Math.ceil(requestedResults / resultsPerPage),
    );
    let webResults: WebSearchResult[] = [];

    for (let pageOffset = 0; pageOffset < pagesToFetch; pageOffset += 1) {
      const pageResults = await fetchPage(startPage + pageOffset);
      if (pageResults.length === 0) {
        break;
      }
      webResults = webResults.concat(pageResults);
      if (webResults.length >= requestedResults) {
        break;
      }
    }

    return webResults.length > 0
      ? {
          web: webResults.slice(0, requestedResults),
        }
      : {};
  } catch (error) {
    logger.error(`There was an error searching for content`, { error });
    return {};
  }
}
