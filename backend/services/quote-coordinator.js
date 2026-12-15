// One process-wide quote budget. Cache only successful results, partitioned by
// session and mode; never substitute demo for live. Kite allows 500 symbols/request
// and 1 quote request/sec. Other API families retain their own limits.
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
class QuoteCoordinator {
  constructor({ now = Date.now, wait = sleep, ttl = 5000, interval = 1100 } = {}) {
    this.now = now; this.wait = wait; this.ttl = ttl; this.interval = interval;
    this.cache = new Map(); this.pending = new Map(); this.tail = Promise.resolve();
    this.nextAt = 0; this.backoffUntil = 0; this.scope = null;
    this.stats = { requests: 0, cacheHits: 0, failures: 0 };
  }
  async get(scope, instruments, fetchQuotes) {
    if (!Array.isArray(instruments)) throw new Error('Quote instruments must be an array');
    const keys = [...new Set(instruments.map(String))].sort();
    if (!keys.length) return {};
    if (keys.length > 500) throw new Error('Quote requests are limited to 500 instruments');
    if (scope !== this.scope) { this.scope = scope; this.cache.clear(); }
    const cached = Object.create(null), missing = [];
    for (const key of keys) {
      const hit = this.cache.get(key);
      if (hit && this.now() - hit.at < this.ttl) cached[key] = hit.value;
      else missing.push(key);
    }
    if (!missing.length) { this.stats.cacheHits++; return cached; }
    const id = JSON.stringify([scope, missing]);
    if (!this.pending.has(id)) {
      if (this.pending.size >= 20) throw new Error('Quote queue busy; retry later');
      const run = async () => {
        if (this.scope !== scope) throw new Error('Quote session changed');
        if (this.now() < this.backoffUntil) throw new Error('Quote provider cooling down');
        const rest = Math.max(0, this.nextAt - this.now());
        if (rest) await this.wait(rest);
        if (this.scope !== scope) throw new Error('Quote session changed');
        const result = Object.create(null), needed = [];
        for (const key of missing) {
          const hit = this.cache.get(key);
          if (hit && this.now() - hit.at < this.ttl) result[key] = hit.value;
          else needed.push(key);
        }
        if (!needed.length) { this.stats.cacheHits++; return result; }
        this.nextAt = this.now() + this.interval; this.stats.requests++;
        try {
          const quotes = await fetchQuotes(needed);
          if (this.scope !== scope) throw new Error('Quote session changed');
          for (const key of needed) if (quotes?.[key] != null) {
            result[key] = quotes[key]; this.cache.set(key, { at: this.now(), value: quotes[key] });
          }
          for (const [key, hit] of this.cache) if (this.now() - hit.at >= this.ttl) this.cache.delete(key);
          return result;
        } catch (error) { this.stats.failures++; this.backoffUntil = this.now() + 15000; throw error; }
      };
      const p = this.tail.then(run);
      this.tail = p.catch(() => {});
      this.pending.set(id, p);
      p.then(() => this.pending.delete(id), () => this.pending.delete(id));
    }
    const result = await this.pending.get(id);
    if (this.scope !== scope) throw new Error('Quote session changed');
    return { ...cached, ...result };
  }
  status() { return { ...this.stats, pending: this.pending.size, cacheSeconds: this.ttl / 1000, coolingDown: this.now() < this.backoffUntil }; }
}
module.exports = { QuoteCoordinator };
