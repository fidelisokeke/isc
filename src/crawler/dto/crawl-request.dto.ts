import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CrawlRequestDto {
  @ApiProperty({
    description: 'The URL of the website to crawl',
    example: 'https://example.com',
  })
  url: string;

  @ApiPropertyOptional({
    description:
      '"simple" uses Axios + Cheerio (fast, no JS rendering). ' +
      '"browser" uses Puppeteer with a headless Chrome browser, rotating ' +
      'user agents, and optional proxy support.',
    enum: ['simple', 'browser'],
    default: 'simple',
    example: 'browser',
  })
  mode?: 'simple' | 'browser';
}
