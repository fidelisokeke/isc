import { CrawlerProcessor } from './crawler.processor';
import { PuppeteerCrawlerService } from './puppeteer-crawler.service';
import { Job } from 'bullmq';
import axios from 'axios';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const SAMPLE_HTML = `
<html>
  <head>
    <title>Test Page</title>
    <meta name="description" content="A test page for our crawler" />
    <link rel="icon" href="/favicon.ico" />
    <link rel="stylesheet" href="/styles/main.css" />
    <script src="/js/app.js"></script>
  </head>
  <body>
    <img src="/images/hero.jpg" alt="Hero" />
    <img src="https://cdn.example.com/logo.png" alt="Logo" />
  </body>
</html>
`;

const fakePuppeteerResult = {
  url: 'https://example.com',
  title: 'Puppeteer Page',
  crawledWith: 'puppeteer',
};

const mockPuppeteerCrawler = {
  crawl: jest.fn().mockResolvedValue(fakePuppeteerResult),
} as unknown as PuppeteerCrawlerService;

describe('CrawlerProcessor', () => {
  let processor: CrawlerProcessor;

  beforeEach(() => {
    processor = new CrawlerProcessor(mockPuppeteerCrawler);
  });

  afterEach(() => jest.clearAllMocks());

  describe('simple mode', () => {
    it('should extract all data points from HTML', async () => {
      mockedAxios.get.mockResolvedValue({ data: SAMPLE_HTML });

      const fakeJob = {
        id: '1',
        data: { url: 'https://example.com', mode: 'simple' },
      } as Job<{ url: string; mode: 'simple' | 'browser' }>;

      const result: any = await processor.process(fakeJob);

      expect(result.title).toBe('Test Page');
      expect(result.metaDescription).toBe('A test page for our crawler');
      expect(result.favicon).toBe('https://example.com/favicon.ico');
      expect(result.scripts).toContain('https://example.com/js/app.js');
      expect(result.stylesheets).toContain('https://example.com/styles/main.css');
      expect(result.images).toContain('https://example.com/images/hero.jpg');
      expect(result.images).toContain('https://cdn.example.com/logo.png');
      expect(result.crawledWith).toBe('axios');
    });

    it('should default to simple mode when no mode is specified', async () => {
      mockedAxios.get.mockResolvedValue({ data: '<html><head><title>Hi</title></head></html>' });

      const fakeJob = {
        id: '2',
        data: { url: 'https://example.com' },
      } as Job<any>;

      const result: any = await processor.process(fakeJob);
      expect(result.crawledWith).toBe('axios');
      expect(mockPuppeteerCrawler.crawl).not.toHaveBeenCalled();
    });

    it('should handle a page with no assets', async () => {
      mockedAxios.get.mockResolvedValue({
        data: '<html><head><title>Empty</title></head><body></body></html>',
      });

      const fakeJob = {
        id: '3',
        data: { url: 'https://empty.com', mode: 'simple' },
      } as Job<any>;

      const result: any = await processor.process(fakeJob);
      expect(result.images).toEqual([]);
      expect(result.scripts).toEqual([]);
    });

    it('should propagate errors when axios fails', async () => {
      mockedAxios.get.mockRejectedValue(new Error('Network error'));

      const fakeJob = {
        id: '4',
        data: { url: 'https://unreachable.com', mode: 'simple' },
      } as Job<any>;

      await expect(processor.process(fakeJob)).rejects.toThrow('Network error');
    });
  });

  describe('browser mode', () => {
    it('should call puppeteerCrawler.crawl and NOT call axios', async () => {
      const fakeJob = {
        id: '5',
        data: { url: 'https://example.com', mode: 'browser' },
      } as Job<any>;

      const result: any = await processor.process(fakeJob);

      expect(mockPuppeteerCrawler.crawl).toHaveBeenCalledWith('https://example.com');
      expect(mockedAxios.get).not.toHaveBeenCalled();
      expect(result.crawledWith).toBe('puppeteer');
    });
  });
});
