import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { CrawlerController } from './crawler.controller';
import { CrawlerService } from './crawler.service';
import { CrawlerProcessor } from './crawler.processor';
import { PuppeteerCrawlerService } from './puppeteer-crawler.service';
import { ProxyModule } from '../proxy/proxy.module';
import { CRAWL_QUEUE } from '../queue/queue.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: CRAWL_QUEUE }),
    ProxyModule,
  ],
  controllers: [CrawlerController],
  providers: [
    CrawlerService,
    CrawlerProcessor,
    PuppeteerCrawlerService,
  ],
})
export class CrawlerModule {}
