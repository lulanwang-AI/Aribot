import zlib from "zlib";
import type { RequestHandler, Response } from "express";

/** Bodies below this size cost more to compress than they save. */
const MIN_BYTES = 1024;

/**
 * Compresses `res.json()` bodies with brotli or gzip when the client accepts
 * it. Only JSON sent through `res.json` is touched, so server-sent event
 * streams, audio and file downloads keep flowing unbuffered. Written against
 * Node's zlib so it adds no dependency.
 */
export function compressJson(): RequestHandler {
  return (req, res, next) => {
    const accept = String(req.headers["accept-encoding"] ?? "");
    const encoding = /\bbr\b/.test(accept) ? "br" : /\bgzip\b/.test(accept) ? "gzip" : null;
    if (!encoding) {
      next();
      return;
    }

    const sendJson = res.json.bind(res);
    res.json = function compressedJson(body?: unknown): Response {
      if (res.headersSent || res.getHeader("Content-Encoding")) return sendJson(body);
      let text: string | undefined;
      try {
        text = JSON.stringify(body);
      } catch {
        return sendJson(body);
      }
      if (text === undefined || text.length < MIN_BYTES) return sendJson(body);

      const finish = (err: Error | null, out: Buffer) => {
        if (res.headersSent) return;
        if (err) {
          sendJson(body);
          return;
        }
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Content-Encoding", encoding);
        res.vary("Accept-Encoding");
        // res.send keeps Express's ETag and 304 handling for buffers.
        res.send(out);
      };
      const raw = Buffer.from(text, "utf8");
      if (encoding === "br") {
        zlib.brotliCompress(
          raw,
          {
            params: {
              [zlib.constants.BROTLI_PARAM_QUALITY]: 4,
              [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
            },
          },
          finish,
        );
      } else {
        zlib.gzip(raw, { level: 6 }, finish);
      }
      return res;
    };
    next();
  };
}
