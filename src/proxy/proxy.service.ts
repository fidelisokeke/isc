import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_2_1) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36 Edg/119.0.0.0',
];

@Injectable()
export class ProxyService {
  private readonly proxies: string[];
  private proxyIndex = 0;
  private agentIndex = 0;

  constructor(private readonly config: ConfigService) {
    const raw = this.config.get<string>('PROXY_LIST', '');
    this.proxies = raw.split(',').map((p) => p.trim()).filter(Boolean);

    if (this.proxies.length === 0) {
      console.warn('[ProxyService] No proxies configured. Browser crawler will use your real IP.');
    } else {
      console.log(`[ProxyService] Loaded ${this.proxies.length} proxy/proxies.`);
    }
  }

  getNextProxy(): string | null {
    if (this.proxies.length === 0) return null;
    const proxy = this.proxies[this.proxyIndex % this.proxies.length];
    this.proxyIndex++;
    return proxy;
  }

  getNextUserAgent(): string {
    const agent = USER_AGENTS[this.agentIndex % USER_AGENTS.length];
    this.agentIndex++;
    return agent;
  }

  getProxyCount(): number {
    return this.proxies.length;
  }
}
