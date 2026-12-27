import { DurableObject } from 'cloudflare:workers';
import worker from './cloudflare-worker.js';
import { GuidanceQuota as QuotaStore } from './guidance-quota.js';

// Keep platform imports here so the routing and storage logic can also run in Node tests.
export class GuidanceQuota extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.quota = new QuotaStore(ctx);
  }
  fetch(request) { return this.quota.fetch(request); }
  alarm() { return this.quota.alarm(); }
}

export default worker;
