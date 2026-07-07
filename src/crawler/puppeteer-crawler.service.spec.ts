import { PuppeteerCrawlerService } from './puppeteer-crawler.service';
import { ProxyService } from '../proxy/proxy.service';
import puppeteer from 'puppeteer';

const mockedLaunch = puppeteer.launch as jest.Mock;

const FAKE_PAGE_DATA = {
  title: 'Test Site',
  metaDescription: 'A great test site',
  favicon: 'https://test.com/favicon.ico',
  scripts: ['https://test.com/app.js'],
  stylesheets: ['https://test.com/style.css'],
  images: ['https://test.com/hero.jpg'],
};

function buildFakeBrowser() {
  const fakePage = {
    setUserAgent: jest.fn().mockResolvedValue(undefined),
    goto: jest.fn().mockResolvedValue(undefined),
    evaluate: jest.fn().mockResolvedValue(FAKE_PAGE_DATA),
  };
  const fakeBrowser = {
    newPage: jest.fn().mockResolvedValue(fakePage),
    close: jest.fn().mockResolvedValue(undefined),
  };
  return { fakeBrowser, fakePage };
}

function buildService(proxyUrl: string | null = null) {
  const fakeProxyService = {
    getNextProxy: jest.fn().mockReturnValue(proxyUrl),
    getNextUserAgent: jest.fn().mockReturnValue('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0'),
  } as unknown as ProxyService;

  const fakeConfig = {
    get: (_key: string, def: any) => def,
  } as any;

  return new PuppeteerCrawlerService(fakeProxyService, fakeConfig);
}

describe('PuppeteerCrawlerService', () => {
  afterEach(() => jest.clearAllMocks());

  it('should launch a browser, scrape data, close the browser, and return results', async () => {
    const { fakeBrowser, fakePage } = buildFakeBrowser();
    mockedLaunch.mockResolvedValue(fakeBrowser);

    const service = buildService();
    const result: any = await service.crawl('https://test.com');

    expect(mockedLaunch).toHaveBeenCalled();
    expect(fakeBrowser.newPage).toHaveBeenCalled();
    expect(fakePage.setUserAgent).toHaveBeenCalled();
    expect(fakePage.goto).toHaveBeenCalledWith('https://test.com', expect.any(Object));
    expect(fakePage.evaluate).toHaveBeenCalled();
    expect(fakeBrowser.close).toHaveBeenCalled();

    expect(result.title).toBe('Test Site');
    expect(result.crawledWith).toBe('puppeteer');
    expect(result.url).toBe('https://test.com');
  });

  it('should include --proxy-server arg when a proxy is configured', async () => {
    const { fakeBrowser } = buildFakeBrowser();
    mockedLaunch.mockResolvedValue(fakeBrowser);

    const service = buildService('http://proxy.example.com:8080');
    await service.crawl('https://test.com');

    const launchArgs = mockedLaunch.mock.calls[0][0];
    expect(launchArgs.args).toContain('--proxy-server=http://proxy.example.com:8080');
  });

  it('should NOT include --proxy-server arg when no proxy is configured', async () => {
    const { fakeBrowser } = buildFakeBrowser();
    mockedLaunch.mockResolvedValue(fakeBrowser);

    const service = buildService(null);
    await service.crawl('https://test.com');

    const launchArgs = mockedLaunch.mock.calls[0][0];
    const hasProxyArg = launchArgs.args.some((a: string) => a.startsWith('--proxy-server'));
    expect(hasProxyArg).toBe(false);
  });

  it('should close the browser even when page.goto throws', async () => {
    const fakePage = {
      setUserAgent: jest.fn().mockResolvedValue(undefined),
      goto: jest.fn().mockRejectedValue(new Error('Navigation timeout')),
      evaluate: jest.fn(),
    };
    const fakeBrowser = {
      newPage: jest.fn().mockResolvedValue(fakePage),
      close: jest.fn().mockResolvedValue(undefined),
    };
    mockedLaunch.mockResolvedValue(fakeBrowser);

    const service = buildService();
    await expect(service.crawl('https://unreachable.com')).rejects.toThrow('Navigation timeout');
    expect(fakeBrowser.close).toHaveBeenCalled();
  });
});
