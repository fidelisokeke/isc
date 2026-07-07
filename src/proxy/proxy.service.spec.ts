import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ProxyService } from './proxy.service';

async function buildService(proxyList: string): Promise<ProxyService> {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      ProxyService,
      {
        provide: ConfigService,
        useValue: {
          get: (key: string, defaultVal: any) => {
            if (key === 'PROXY_LIST') return proxyList;
            return defaultVal;
          },
        },
      },
    ],
  }).compile();

  return module.get<ProxyService>(ProxyService);
}

describe('ProxyService', () => {
  describe('with no proxies configured', () => {
    let service: ProxyService;

    beforeEach(async () => {
      service = await buildService('');
    });

    it('should return null from getNextProxy', () => {
      expect(service.getNextProxy()).toBeNull();
    });

    it('should still return a user agent', () => {
      const agent = service.getNextUserAgent();
      expect(agent).toBeTruthy();
      expect(typeof agent).toBe('string');
    });

    it('should report 0 proxies', () => {
      expect(service.getProxyCount()).toBe(0);
    });
  });

  describe('with multiple proxies configured', () => {
    let service: ProxyService;
    const PROXY_A = 'http://user:pass@proxy1.com:8080';
    const PROXY_B = 'http://user:pass@proxy2.com:8080';

    beforeEach(async () => {
      service = await buildService(`${PROXY_A},${PROXY_B}`);
    });

    it('should report correct proxy count', () => {
      expect(service.getProxyCount()).toBe(2);
    });

    it('should rotate proxies in round-robin order', () => {
      expect(service.getNextProxy()).toBe(PROXY_A);
      expect(service.getNextProxy()).toBe(PROXY_B);
      expect(service.getNextProxy()).toBe(PROXY_A);
    });

    it('should rotate user agents independently of proxy rotation', () => {
      const agent1 = service.getNextUserAgent();
      const agent2 = service.getNextUserAgent();
      expect(agent1).not.toBe(agent2);
    });

    it('should cycle through all user agents without repeating too soon', () => {
      const agents = new Set<string>();
      for (let i = 0; i < 6; i++) {
        agents.add(service.getNextUserAgent());
      }
      expect(agents.size).toBe(6);
    });
  });
});
