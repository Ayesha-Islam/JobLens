import https from 'https';

export function httpsGet(url: string, timeoutMs = 15000): Promise<string> {
  const maxBytes = 5 * 1024 * 1024;
  const maxRedirects = 5;

  return new Promise((resolve, reject) => {
    const request = (target: string, redirects: number): void => {
      const req = https.get(target, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
          'Accept': 'application/json, text/plain, */*',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      }, (res) => {
        const status = res.statusCode ?? 0;

        if ([301, 302, 303, 307, 308].includes(status)) {
          const location = res.headers.location;
          res.resume();

          if (!location || redirects >= maxRedirects) {
            reject(new Error(`httpsGet redirect error ${status} for ${target}`));
            return;
          }

          let next: string;
          try {
            next = new URL(location, target).toString();
          } catch {
            reject(new Error(`httpsGet invalid redirect for ${target}`));
            return;
          }

          request(next, redirects + 1);
          return;
        }

        if (status < 200 || status >= 300) {
          res.resume();
          reject(new Error(`httpsGet ${status} for ${target}`));
          return;
        }

        let data = '';
        let size = 0;
        res.setEncoding('utf8');
        res.on('data', chunk => {
          size += Buffer.byteLength(chunk, 'utf8');
          if (size > maxBytes) {
            req.destroy();
            reject(new Error(`httpsGet response too large for ${target}`));
            return;
          }
          data += chunk;
        });
        res.on('end', () => resolve(data));
        res.on('error', reject);
      });

      req.setTimeout(timeoutMs, () => {
        req.destroy();
        reject(new Error(`httpsGet timeout: ${target}`));
      });
      req.on('error', reject);
    };

    request(url, 0);
  });
}


export async function httpsGetWithRetry(url: string, timeoutMs = 15000, retries = 2): Promise<string> {
  let lastError: unknown;
  for (let i = 0; i < retries; i++) {
    try {
      return await httpsGet(url, timeoutMs);
    } catch (err) {
      lastError = err;
      if (i < retries - 1) await new Promise(r => setTimeout(r, 900 * (i + 1)));
    }
  }
  throw lastError;
}
