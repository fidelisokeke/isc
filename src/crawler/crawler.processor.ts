import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import axios from 'axios';
import * as cheerio from 'cheerio';
import { CRAWL_QUEUE } from '../queue/queue.module';
import { PuppeteerCrawlerService } from './puppeteer-crawler.service';

interface CrawlJobData {
  url: string;
  mode?: 'simple' | 'browser';
}

@Processor(CRAWL_QUEUE)
export class CrawlerProcessor extends WorkerHost {
  constructor(private readonly puppeteerCrawler: PuppeteerCrawlerService) {
    super();
  }

  async process(job: Job<CrawlJobData>): Promise<object> {
    const { url, mode = 'simple' } = job.data;

    console.log(`[CrawlerProcessor] Job ${job.id} | mode: ${mode} | url: ${url}`);

    if (mode === 'browser') {
      return this.puppeteerCrawler.crawl(url);
    }

    return this.simpleCrawl(url);
  }

  private async simpleCrawl(url: string): Promise<object> {
    const response = await axios.get(url, {
      responseType: 'text',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; CrawlerBot/1.0; +https://example.com/bot)',
      },
      timeout: 10000,
    });

    const html: string = response.data;
    const $ = cheerio.load(html);

    const title = $('title').text().trim();
    const metaDescription = $('meta[name="description"]').attr('content') || '';

    const faviconHref =
      $('link[rel="icon"]').attr('href') ||
      $('link[rel="shortcut icon"]').attr('href') ||
      '/favicon.ico';

    const favicon = faviconHref.startsWith('http')
      ? faviconHref
      : new URL(faviconHref, url).href;

    const scripts = $('script[src]')
      .map((_, el) => $(el).attr('src'))
      .get()
      .filter(Boolean)
      .map((src) => (src.startsWith('http') ? src : new URL(src, url).href));

    const stylesheets = $('link[rel="stylesheet"]')
      .map((_, el) => $(el).attr('href'))
      .get()
      .filter(Boolean)
      .map((href) => (href.startsWith('http') ? href : new URL(href, url).href));

    const images = $('img[src]')
      .map((_, el) => $(el).attr('src'))
      .get()
      .filter(Boolean)
      .map((src) => (src.startsWith('http') ? src : new URL(src, url).href));

    console.log(`[CrawlerProcessor] Job done (simple). Found ${images.length} images, ${scripts.length} scripts.`);

    return {
      url,
      title,
      metaDescription,
      favicon,
      scripts,
      stylesheets,
      images,
      crawledAt: new Date().toISOString(),
      crawledWith: 'axios',
    };
  }
}
