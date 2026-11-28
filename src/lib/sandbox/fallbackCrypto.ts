import CryptoJS from 'crypto-js';
import { bytesToBase64 } from './base64';

const hashData = (algorithm: string, data: string): CryptoJS.lib.WordArray => {
  switch (algorithm) {
    case 'MD5':
      return CryptoJS.MD5(data);
    case 'SHA-1':
      return CryptoJS.SHA1(data);
    case 'SHA-256':
      return CryptoJS.SHA256(data);
    case 'SHA-384':
      return CryptoJS.SHA384(data);
    case 'SHA-512':
      return CryptoJS.SHA512(data);
    default:
      throw new Error(`Unsupported digest algorithm: ${algorithm}`);
  }
};

export const digestStringFallback = (
  algorithm: string,
  data: string,
  options?: unknown,
): string => {
  const encoding =
    options && typeof options === 'object' && 'encoding' in options
      ? String((options as { encoding?: unknown }).encoding ?? 'hex')
      : 'hex';
  const hash = hashData(algorithm, data);
  if (encoding === 'base64') {
    return hash.toString(CryptoJS.enc.Base64);
  }
  return hash.toString(CryptoJS.enc.Hex);
};

export const getRandomBytesFallback = (byteCount: number): string => {
  const bytes = new Uint8Array(byteCount);
  const webCrypto = globalThis.crypto;
  if (webCrypto?.getRandomValues) {
    webCrypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToBase64(bytes);
};