import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { CrawlerService } from './crawler.service';
import { CrawlRequestDto } from './dto/crawl-request.dto';

@ApiTags('crawler')
@Controller()
export class CrawlerController {
  constructor(private readonly crawlerService: CrawlerService) {}

  @Post('crawl')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Start a new crawl job for the given URL' })
  @ApiResponse({
    status: 202,
    description: 'Crawl job has been queued successfully',
    schema: { example: { jobId: '1' } },
  })
  @ApiResponse({ status: 400, description: 'URL is missing or invalid' })
  async startCrawl(@Body() body: CrawlRequestDto) {
    if (!body.url) {
      throw new BadRequestException('url field is required');
    }

    try {
      new URL(body.url);
    } catch {
      throw new BadRequestException('url field must be a valid URL');
    }

    return this.crawlerService.enqueueJob(body.url, body.mode ?? 'simple');
  }

  @Get('status/:id')
  @ApiOperation({ summary: 'Get the status of a crawl job by its ID' })
  @ApiParam({ name: 'id', description: 'The crawl job ID returned by POST /crawl' })
  @ApiResponse({ status: 200, description: 'Job status and data' })
  async getStatus(@Param('id') id: string) {
    return this.crawlerService.getJobStatus(id);
  }

  @Delete('cancel/:id')
  @ApiOperation({ summary: 'Cancel a pending crawl job by its ID' })
  @ApiParam({ name: 'id', description: 'The crawl job ID to cancel' })
  @ApiResponse({ status: 200, description: 'Job cancelled successfully' })
  @ApiResponse({ status: 200, description: 'Job not found' })
  async cancelJob(@Param('id') id: string) {
    return this.crawlerService.cancelJob(id);
  }
}
