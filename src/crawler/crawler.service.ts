import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue, Job } from 'bullmq';
import { CRAWL_QUEUE } from '../queue/queue.module';

@Injectable()
export class CrawlerService {
  constructor(
    @InjectQueue(CRAWL_QUEUE) private readonly crawlQueue: Queue,
  ) {}

  async enqueueJob(
    url: string,
    mode: 'simple' | 'browser' = 'simple',
  ): Promise<{ jobId: string }> {
    const job = await this.crawlQueue.add('crawl-url', { url, mode });
    return { jobId: job.id };
  }

  async getJobStatus(jobId: string): Promise<object> {
    const job: Job = await this.crawlQueue.getJob(jobId);

    if (!job) {
      return { status: 'not_found', jobId };
    }

    const state = await job.getState();

    return {
      jobId,
      url: job.data.url,
      status: state,
      result: job.returnvalue || null,
      error: job.failedReason || null,
      createdAt: job.timestamp ? new Date(job.timestamp).toISOString() : null,
      processedAt: job.processedOn ? new Date(job.processedOn).toISOString() : null,
      finishedAt: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
    };
  }

  async cancelJob(jobId: string): Promise<{ message: string }> {
    const job: Job = await this.crawlQueue.getJob(jobId);

    if (!job) {
      return { message: `Job ${jobId} not found` };
    }

    try {
      await job.remove();
      return { message: `Job ${jobId} has been cancelled` };
    } catch (err) {
      const state = await job.getState();
      return {
        message: `Job ${jobId} cannot be cancelled — it is currently ${state} (already being processed)`,
      };
    }
  }
}
