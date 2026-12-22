"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  type HashAlgorithm,
  binaryToText,
  computeHashHex,
  decodeBase64,
  decodeHtmlEntities,
  decodeUrl,
  encodeBase64,
  encodeHtmlEntities,
  encodeUrl,
  escapeJsonString,
  hexToText,
  parseTimestampInput,
  textToBinary,
  textToHex,
  unescapeJsonString,
} from "@/lib/data/encoders";
import { decodeJwt, verifyJwtHmac } from "@/lib/data/jwt";

type SubMode = "codec" | "jwt" | "timestamp" | "hash";
type CodecKind = "base64" | "base64url" | "url" | "url_form" | "hex" | "binary" | "html" | "json_escape";

const SAMPLE_JWT =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJlbmctNDIiLCJyb2xlIjoiYXJjaGl0ZWN0IiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjE5MDAwMDAwMDB9.placeholder-signature-replace-to-verify";

export function EncodeTokenView() {
  const [subMode, setSubMode] = useState<SubMode>("codec");

  // Codec state
  const [codec, setCodec] = useState<CodecKind>("base64");
  const [direction, setDirection] = useState<"encode" | "decode">("encode");
  const [codecInput, setCodecInput] = useState('{"bus":"ARINC-429","label":"203"}');
  const [copied, setCopied] = useState<string | null>(null);

  // JWT state
  const [jwtInput, setJwtInput] = useState(SAMPLE_JWT);
  const [jwtSecret, setJwtSecret] = useState("");
  const [jwtVerify, setJwtVerify] = useState<{ verified: boolean; reason: string; unsupported?: boolean } | null>(null);

  // Timestamp state
  const [tsInput, setTsInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Hash state
  const [hashInput, setHashInput] = useState("abc");
  const [hashFileBytes, setHashFileBytes] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [hashes, setHashes] = useState<Partial<Record<HashAlgorithm, string>>>({});
  const hashFileRef = useRef<HTMLInputElement>(null);

  const codecOutput = useMemo(() => {
    try {
      if (direction === "encode") {
        switch (codec) {
          case "base64": return { value: encodeBase64(codecInput, false), error: null };
          case "base64url": return { value: encodeBase64(codecInput, true), error: null };
          case "url": return { value: encodeUrl(codecInput, false), error: null };
          case "url_form": return { value: encodeUrl(codecInput, true), error: null };
          case "hex": return { value: textToHex(codecInput, " "), error: null };
          case "binary": return { value: textToBinary(codecInput, " "), error: null };
          case "html": return { value: encodeHtmlEntities(codecInput), error: null };
          case "json_escape": return { value: escapeJsonString(codecInput), error: null };
        }
      } else {
        switch (codec) {
          case "base64":
          case "base64url": return { value: decodeBase64(codecInput), error: null };
          case "url": return { value: decodeUrl(codecInput, false), error: null };
          case "url_form": return { value: decodeUrl(codecInput, true), error: null };
          case "hex": return { value: hexToText(codecInput), error: null };
          case "binary": return { value: binaryToText(codecInput), error: null };
          case "html": return { value: decodeHtmlEntities(codecInput), error: null };
          case "json_escape": return { value: unescapeJsonString(codecInput), error: null };
        }
      }
    } catch (err) {
      return { value: "", error: err instanceof Error ? err.message : String(err) };
    }
  }, [codec, direction, codecInput]);

  const decodedJwt = useMemo(() => decodeJwt(jwtInput), [jwtInput]);
  const tsInfo = useMemo(() => parseTimestampInput(tsInput, nowMs), [tsInput, nowMs]);

  useEffect(() => {
    let cancelled = false;
    const algos: HashAlgorithm[] = ["SHA-1", "SHA-256", "SHA-384", "SHA-512"];
    const source = hashFileBytes ? hashFileBytes.bytes : hashInput;
    Promise.all(algos.map(async (a) => [a, await computeHashHex(source, a)] as const))
      .then((pairs) => {
        if (!cancelled) setHashes(Object.fromEntries(pairs));
      })
      .catch(() => {
        if (!cancelled) setHashes({});
      });
    return () => {
      cancelled = true;
    };
  }, [hashInput, hashFileBytes]);

  const handleVerifyJwt = async () => {
    const res = await verifyJwtHmac(jwtInput, jwtSecret);
    setJwtVerify(res);
  };

  const copyText = (val: string, id: string) => {
    void navigator.clipboard?.writeText(val);
    setCopied(id);
    setTimeout(() => setCopied(null), 1300);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* SUB-MODE BAR */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border-subtle)] bg-[var(--t-surface)] px-3 py-1.5 text-xs">
        <div className="inline-flex flex-wrap rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5 font-mono text-[11px]">
          {(
            [
              { id: "codec", label: "Base64 / URL / Hex / Escape" },
              { id: "jwt", label: "JWT Inspector" },
              { id: "timestamp", label: "Timestamps" },
              { id: "hash", label: "SHA Hashing" },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSubMode(m.id)}
              className={`rounded px-2.5 py-0.5 font-semibold ${
                subMode === m.id
                  ? "bg-[var(--t-surface)] text-[var(--t-text)] shadow-xs"
                  : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <span className="font-mono text-[10px] text-[var(--t-text-muted)]">
          Web Crypto API · Zero secrets leave this browser
        </span>
      </div>

      {/* CODEC MODE */}
      {subMode === "codec" && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-3 py-1.5 text-xs">
            <select
              aria-label="Codec type"
              value={codec}
              onChange={(e) => setCodec(e.target.value as CodecKind)}
              className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--t-text)]"
            >
              <option value="base64">Base64 (UTF-8)</option>
              <option value="base64url">Base64URL</option>
              <option value="url">URL Component</option>
              <option value="url_form">URL Form (+ spaces)</option>
              <option value="hex">Hex Bytes</option>
              <option value="binary">Binary (8-bit)</option>
              <option value="html">HTML Entities</option>
              <option value="json_escape">JSON / String Escape</option>
            </select>

            <div className="inline-flex rounded border border-[var(--t-border)] bg-[var(--t-surface)] p-0.5 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => setDirection("encode")}
                className={`rounded px-2 py-0.5 ${
                  direction === "encode" ? "bg-[var(--t-accent)] font-semibold text-white" : "text-[var(--t-text-muted)]"
                }`}
              >
                Encode
              </button>
              <button
                type="button"
                onClick={() => setDirection("decode")}
                className={`rounded px-2 py-0.5 ${
                  direction === "decode" ? "bg-[var(--t-accent)] font-semibold text-white" : "text-[var(--t-text-muted)]"
                }`}
              >
                Decode
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!codecOutput.error) {
                  setCodecInput(codecOutput.value);
                  setDirection((d) => (d === "encode" ? "decode" : "encode"));
                }
              }}
              className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--t-text)] hover:border-[var(--t-accent)]"
            >
              ⇅ Swap Input / Output
            </button>
          </div>

          <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-2">
            <div className="flex min-h-0 flex-col border-b border-[var(--t-border)] lg:border-r lg:border-b-0">
              <div className="border-b border-[var(--t-border-subtle)] bg-[var(--t-surface)] px-3 py-1 font-mono text-[10px] text-[var(--t-text-muted)]">
                INPUT
              </div>
              <textarea
                aria-label="Codec input"
                value={codecInput}
                onChange={(e) => setCodecInput(e.target.value)}
                spellCheck={false}
                className="min-h-0 flex-1 resize-none bg-[var(--t-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--t-text)] outline-none"
              />
            </div>

            <div className="flex min-h-0 flex-col">
              <div className="flex items-center justify-between border-b border-[var(--t-border-subtle)] bg-[var(--t-surface)] px-3 py-1 font-mono text-[10px] text-[var(--t-text-muted)]">
                <span>OUTPUT</span>
                <button
                  type="button"
                  onClick={() => copyText(codecOutput.value, "codec")}
                  className="rounded border border-[var(--t-border)] px-1.5 py-0.5 hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
                >
                  {copied === "codec" ? "Copied ✓" : "Copy"}
                </button>
              </div>
              {codecOutput.error ? (
                <div className="p-3 font-mono text-xs text-rose-600 dark:text-rose-400">
                  {codecOutput.error}
                </div>
              ) : (
                <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-all bg-[var(--t-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--t-text)]">
                  {codecOutput.value}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}

      {/* JWT MODE */}
      {subMode === "jwt" && (
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-2">
          <div className="flex min-h-0 flex-col border-b border-[var(--t-border)] p-3 lg:border-r lg:border-b-0">
            <label className="mb-1 font-mono text-[10px] uppercase text-[var(--t-text-muted)]">
              Encoded JWT (header.payload.signature — Bearer prefix stripped automatically)
            </label>
            <textarea
              aria-label="JWT token input"
              value={jwtInput}
              onChange={(e) => {
                setJwtInput(e.target.value);
                setJwtVerify(null);
              }}
              spellCheck={false}
              className="min-h-[140px] flex-1 resize-none rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--t-text)] outline-none focus:border-[var(--t-accent)]"
            />

            <div className="mt-3 space-y-2 rounded-lg border border-[var(--t-border-subtle)] bg-[var(--t-surface)] p-3">
              <div className="font-mono text-[10px] font-bold uppercase text-[var(--t-text-muted)]">
                Optional Local Signature Verify (HS256 / HS384 / HS512)
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={jwtSecret}
                  onChange={(e) => {
                    setJwtSecret(e.target.value);
                    setJwtVerify(null);
                  }}
                  placeholder="Enter HMAC secret (stays in RAM)…"
                  className="min-w-[180px] flex-1 rounded border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1 font-mono text-xs text-[var(--t-text)] outline-none focus:border-[var(--t-accent)]"
                />
                <button
                  type="button"
                  onClick={() => void handleVerifyJwt()}
                  className="rounded bg-[var(--t-accent)] px-3 py-1 font-mono text-[11px] font-semibold text-white hover:bg-[var(--t-accent-hover)]"
                >
                  Verify Locally
                </button>
              </div>
              {jwtVerify && (
                <div
                  className={`rounded px-2.5 py-1.5 font-mono text-[11px] ${
                    jwtVerify.verified
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : jwtVerify.unsupported
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "bg-rose-500/15 text-rose-700 dark:text-rose-400"
                  }`}
                >
                  {jwtVerify.verified ? "✓ " : "✕ "}
                  {jwtVerify.reason}
                </div>
              )}
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-auto bg-[var(--t-bg)] p-3 text-xs">
            {!decodedJwt.valid ? (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 font-mono text-rose-700 dark:text-rose-300">
                {decodedJwt.error}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[var(--t-surface-2)] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--t-text)]">
                    alg: {decodedJwt.alg ?? "unknown"}
                  </span>
                  {decodedJwt.claims.some((c) => c.name === "exp") && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                        decodedJwt.isExpired
                          ? "bg-rose-500/15 text-rose-700 dark:text-rose-400"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      }`}
                    >
                      {decodedJwt.isExpired ? "Expired" : "Not Expired"}
                    </span>
                  )}
                </div>

                <div>
                  <div className="mb-1 font-mono text-[10px] font-bold uppercase text-[var(--t-text-muted)]">
                    Header
                  </div>
                  <pre className="rounded-lg border border-[var(--t-border-subtle)] bg-[var(--t-surface)] p-3 font-mono text-xs text-[var(--t-text)]">
                    {JSON.stringify(decodedJwt.header, null, 2)}
                  </pre>
                </div>

                <div>
                  <div className="mb-1 font-mono text-[10px] font-bold uppercase text-[var(--t-text-muted)]">
                    Payload
                  </div>
                  <pre className="rounded-lg border border-[var(--t-border-subtle)] bg-[var(--t-surface)] p-3 font-mono text-xs text-[var(--t-text)]">
                    {JSON.stringify(decodedJwt.payload, null, 2)}
                  </pre>
                </div>

                {decodedJwt.claims.length > 0 && (
                  <div className="space-y-1">
                    <div className="font-mono text-[10px] font-bold uppercase text-[var(--t-text-muted)]">
                      Time Claims
                    </div>
                    {decodedJwt.claims.map((c) => (
                      <div
                        key={c.name}
                        className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--t-border-subtle)] bg-[var(--t-surface)] px-3 py-1.5 font-mono text-[11px]"
                      >
                        <span className="font-bold text-[var(--t-accent)]">{c.name}</span>
                        <span className="text-[var(--t-text)]">{c.iso}</span>
                        <span className={c.expired ? "text-rose-500" : "text-[var(--t-text-muted)]"}>
                          {c.label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* TIMESTAMP MODE */}
      {subMode === "timestamp" && (
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-3 overflow-auto p-4 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <input
              aria-label="Timestamp or ISO date input"
              type="text"
              value={tsInput}
              onChange={(e) => setTsInput(e.target.value)}
              placeholder="Epoch (s/ms/µs) or ISO-8601 date…"
              className="min-w-[220px] flex-1 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 font-mono text-xs text-[var(--t-text)] outline-none focus:border-[var(--t-accent)]"
            />
            <button
              type="button"
              onClick={() => {
                const now = Date.now();
                setNowMs(now);
                setTsInput(String(Math.floor(now / 1000)));
              }}
              className="rounded-lg bg-[var(--t-accent)] px-3 py-2 font-mono text-[11px] font-semibold text-white hover:bg-[var(--t-accent-hover)]"
            >
              Now (Unix s)
            </button>
          </div>

          {!tsInfo.valid ? (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 font-mono text-rose-700 dark:text-rose-300">
              {tsInfo.error}
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)]">
              <table className="w-full border-collapse font-mono text-xs">
                <tbody className="divide-y divide-[var(--t-border-subtle)]">
                  {[
                    ["Detected Input", tsInfo.detectedUnit ?? "—"],
                    ["Epoch Seconds", String(tsInfo.epochSeconds)],
                    ["Epoch Milliseconds", String(tsInfo.epochMs)],
                    ["ISO-8601 (UTC)", tsInfo.isoUtc ?? "—"],
                    ["UTC String", tsInfo.utcString ?? "—"],
                    ["Relative", tsInfo.relative ?? "—"],
                  ].map(([k, v]) => (
                    <tr key={k}>
                      <td className="w-44 bg-[var(--t-surface-2)] px-3 py-2 text-[var(--t-text-muted)]">
                        {k}
                      </td>
                      <td className="px-3 py-2 text-[var(--t-text)]">{v}</td>
                      <td className="w-16 px-2 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => copyText(v, k)}
                          className="rounded border border-[var(--t-border)] px-1.5 py-0.5 text-[10px] hover:border-[var(--t-accent)]"
                        >
                          {copied === k ? "✓" : "Copy"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* HASH MODE */}
      {subMode === "hash" && (
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3 overflow-auto p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase text-[var(--t-text-muted)]">
              {hashFileBytes
                ? `Hashing local file: ${hashFileBytes.name} (${hashFileBytes.bytes.byteLength} bytes)`
                : "Hash Text (or drop/open a local file)"}
            </span>
            <div className="flex gap-2">
              <input
                ref={hashFileRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  void file.arrayBuffer().then((buf) => {
                    setHashFileBytes({ name: file.name, bytes: new Uint8Array(buf) });
                  });
                }}
              />
              <button
                type="button"
                onClick={() => hashFileRef.current?.click()}
                className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 py-1 font-mono text-[10px] hover:border-[var(--t-accent)]"
              >
                Open Local File
              </button>
              {hashFileBytes && (
                <button
                  type="button"
                  onClick={() => setHashFileBytes(null)}
                  className="rounded border border-[var(--t-border)] px-2.5 py-1 font-mono text-[10px] text-[var(--t-text-muted)]"
                >
                  Use Text Instead
                </button>
              )}
            </div>
          </div>

          {!hashFileBytes && (
            <textarea
              aria-label="Text to hash"
              value={hashInput}
              onChange={(e) => setHashInput(e.target.value)}
              spellCheck={false}
              rows={4}
              className="resize-none rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] p-3 font-mono text-xs text-[var(--t-text)] outline-none focus:border-[var(--t-accent)]"
            />
          )}

          <div className="overflow-hidden rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)]">
            <table className="w-full border-collapse font-mono text-[11px]">
              <tbody className="divide-y divide-[var(--t-border-subtle)]">
                {(["SHA-1", "SHA-256", "SHA-384", "SHA-512"] as const).map((alg) => (
                  <tr key={alg}>
                    <td className="w-24 bg-[var(--t-surface-2)] px-3 py-2 font-bold text-[var(--t-accent)]">
                      {alg}
                    </td>
                    <td className="break-all px-3 py-2 text-[var(--t-text)]">
                      {hashes[alg] ?? "…"}
                    </td>
                    <td className="w-16 px-2 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => copyText(hashes[alg] ?? "", alg)}
                        className="rounded border border-[var(--t-border)] px-1.5 py-0.5 text-[10px] hover:border-[var(--t-accent)]"
                      >
                        {copied === alg ? "✓" : "Copy"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
