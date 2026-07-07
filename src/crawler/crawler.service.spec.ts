import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import { CrawlerService } from './crawler.service';
import { CRAWL_QUEUE } from '../queue/queue.module';

const mockQueue = {
  add: jest.fn(),
  getJob: jest.fn(),
};

describe('CrawlerService', () => {
  let service: CrawlerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CrawlerService,
        {
          provide: getQueueToken(CRAWL_QUEUE),
          useValue: mockQueue,
        },
      ],
    }).compile();

    service = module.get<CrawlerService>(CrawlerService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('enqueueJob', () => {
    it('should add a job to the queue and return the job id', async () => {
      const fakeJob = { id: '42' };
      mockQueue.add.mockResolvedValue(fakeJob);

      const result = await service.enqueueJob('https://example.com');

      expect(mockQueue.add).toHaveBeenCalledWith('crawl-url', {
        url: 'https://example.com',
        mode: 'simple',
      });
      expect(result).toEqual({ jobId: '42' });
    });
  });

  describe('getJobStatus', () => {
    it('should return not_found when the job does not exist', async () => {
      mockQueue.getJob.mockResolvedValue(null);

      const result = await service.getJobStatus('999');
      expect(result).toEqual({ status: 'not_found', jobId: '999' });
    });

    it('should return job status and result for a completed job', async () => {
      const fakeJob = {
        id: '1',
        data: { url: 'https://example.com' },
        getState: jest.fn().mockResolvedValue('completed'),
        returnvalue: { title: 'Example Domain', images: [] },
        failedReason: null,
        timestamp: 1700000000000,
        processedOn: 1700000001000,
        finishedOn: 1700000002000,
      };
      mockQueue.getJob.mockResolvedValue(fakeJob);

      const result: any = await service.getJobStatus('1');

      expect(result.status).toBe('completed');
      expect(result.result).toEqual({ title: 'Example Domain', images: [] });
      expect(result.jobId).toBe('1');
    });

    it('should return error message for a failed job', async () => {
      const fakeJob = {
        id: '2',
        data: { url: 'https://bad-url.com' },
        getState: jest.fn().mockResolvedValue('failed'),
        returnvalue: null,
        failedReason: 'Connection refused',
        timestamp: 1700000000000,
        processedOn: null,
        finishedOn: null,
      };
      mockQueue.getJob.mockResolvedValue(fakeJob);

      const result: any = await service.getJobStatus('2');

      expect(result.status).toBe('failed');
      expect(result.error).toBe('Connection refused');
    });
  });

  describe('cancelJob', () => {
    it('should return not found message when job does not exist', async () => {
      mockQueue.getJob.mockResolvedValue(null);

      const result = await service.cancelJob('999');
      expect(result).toEqual({ message: 'Job 999 not found' });
    });

    it('should remove the job and return a success message', async () => {
      const fakeJob = {
        id: '5',
        remove: jest.fn().mockResolvedValue(undefined),
      };
      mockQueue.getJob.mockResolvedValue(fakeJob);

      const result = await service.cancelJob('5');

      expect(fakeJob.remove).toHaveBeenCalled();
      expect(result).toEqual({ message: 'Job 5 has been cancelled' });
    });
  });
});
