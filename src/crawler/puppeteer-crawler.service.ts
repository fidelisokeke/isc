import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as puppeteer from 'puppeteer';
import Bottleneck from 'bottleneck';
import { ProxyService } from '../proxy/proxy.service';

@Injectable()
export class PuppeteerCrawlerService {
  private readonly limiter: Bottleneck;

  constructor(
    private readonly proxyService: ProxyService,
    private readonly config: ConfigService,
  ) {
    const maxConcurrent = this.config.get<number>('MAX_CONCURRENT', 2);
    const minTime = this.config.get<number>('MIN_TIME_MS', 1000);

    this.limiter = new Bottleneck({ maxConcurrent, minTime });

    console.log(`[PuppeteerCrawlerService] Rate limiter: maxConcurrent=${maxConcurrent}, minTime=${minTime}ms`);
  }

  async crawl(url: string): Promise<object> {
    return this.limiter.schedule(() => this.runCrawl(url));
  }

  private async runCrawl(url: string): Promise<object> {
    const proxy = this.proxyService.getNextProxy();
    const userAgent = this.proxyService.getNextUserAgent();

    console.log(`[PuppeteerCrawlerService] Crawling ${url} | proxy: ${proxy ?? 'none'} | agent: ...${userAgent.slice(-30)}`);

    const args = ['--no-sandbox', '--disable-setuid-sandbox'];

    if (proxy) {
      args.push(`--proxy-server=${proxy}`);
    }

    const browser = await puppeteer.launch({ headless: true, args });

    try {
      const page = await browser.newPage();
      await page.setUserAgent(userAgent);
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 15000 });

      const data = await page.evaluate((pageUrl) => {
        const title = document.title;

        const metaDesc = document.querySelector('meta[name="description"]');
        const metaDescription = metaDesc ? (metaDesc as HTMLMetaElement).content : '';

        const iconEl =
          document.querySelector('link[rel="icon"]') ||
          document.querySelector('link[rel="shortcut icon"]');
        const favicon = iconEl
          ? (iconEl as HTMLLinkElement).href
          : `${new URL(pageUrl).origin}/favicon.ico`;

        const scripts = Array.from(document.querySelectorAll('script[src]'))
          .map((el) => (el as HTMLScriptElement).src)
          .filter(Boolean);

        const stylesheets = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
          .map((el) => (el as HTMLLinkElement).href)
          .filter(Boolean);

        const images = Array.from(document.querySelectorAll('img[src]'))
          .map((el) => (el as HTMLImageElement).src)
          .filter(Boolean);

        return { title, metaDescription, favicon, scripts, stylesheets, images };
      }, url);

      return {
        url,
        ...data,
        crawledAt: new Date().toISOString(),
        crawledWith: 'puppeteer',
        proxy: proxy ?? 'none',
        userAgent,
      };
    } finally {
      await browser.close();
    }
  }
}
