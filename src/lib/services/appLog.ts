import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { mainStorage } from '../storage/storageService';

/**
 * Lightweight JS log buffer (Vega parity for the About → Troubleshooting
 * section). Keeps the newest lines in memory and mirrors them to a file so the
 * user can export them with a bug report. Detailed logging (console.log/debug)
 * is kept only while enabled, and turns itself off after 24 hours.
 */

const DETAILED_UNTIL_KEY = 'logging.detailedUntil';
const DETAILED_DURATION_MS = 24 * 60 * 60 * 1000;
const MAX_LINES = 2000;
const MAX_LINE_CHARS = 4000;

type Level = 'info' | 'warn' | 'error' | 'debug';

let buffer: string[] = [];
let detailed = false;
let installed = false;

const logFile = () => new File(Paths.cache, 'astra-log.txt');

const redact = (text: string): string =>
  text
    .replace(/https?:\/\/[^\s"'<>]+/gi, (value) => {
      try {
        return `${new URL(value).origin}/[redacted]`;
      } catch {
        return '[redacted URL]';
      }
    })
    .replace(/("(?:authorization|cookie|set-cookie|token|password)"\s*:\s*")[^"]*/gi, '$1[redacted]');

const formatArg = (arg: unknown): string => {
  if (arg instanceof Error) return arg.stack || `${arg.name}: ${arg.message}`;
  if (typeof arg === 'string') return arg;
  try {
    return JSON.stringify(arg) ?? String(arg);
  } catch {
    return String(arg);
  }
};

const persist = () => {
  try {
    const file = logFile();
    if (!file.exists) file.create();
    file.write(buffer.join('\n'));
  } catch {
    // Disk full / unavailable — keep the in-memory buffer only.
  }
};

const record = (level: Level, args: unknown[]) => {
  let message = args.map(formatArg).join(' ');
  if (message.length > MAX_LINE_CHARS) message = `${message.slice(0, MAX_LINE_CHARS)}…`;
  const line = `${new Date().toISOString()} ${level.toUpperCase()} ${message}`;
  buffer.push(line);
  if (buffer.length > MAX_LINES) buffer = buffer.slice(buffer.length - MAX_LINES);
  persist();
};

export const isDetailedLoggingEnabled = (): boolean =>
  (mainStorage.getNumber(DETAILED_UNTIL_KEY) ?? 0) > Date.now();

export const setDetailedLogging = (enabled: boolean): void => {
  mainStorage.setNumber(DETAILED_UNTIL_KEY, enabled ? Date.now() + DETAILED_DURATION_MS : 0);
  detailed = enabled;
};

export const shareLogs = async (extraHeader?: string): Promise<void> => {
  const file = logFile();
  if (!file.exists) file.create();
  file.write((extraHeader ? `${extraHeader}\n` : '') + buffer.join('\n'));
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is unavailable on this device');
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/plain',
    dialogTitle: 'Share app logs',
    UTI: 'public.plain-text',
  });
};

export const clearLogs = async (): Promise<void> => {
  buffer = [];
  try {
    const file = logFile();
    if (file.exists) file.delete();
  } catch {
    // Ignore — the in-memory buffer is already cleared.
  }
};

/** Routes console output into the log file (Vega parity). */
export const installAppLog = (isDev: boolean): void => {
  if (installed) return;
  installed = true;
  detailed = isDetailedLoggingEnabled();

  const original = {
    log: console.log,
    debug: console.debug,
    info: console.info,
    warn: console.warn,
    error: console.error,
  };
  const wrap =
    (level: Level, forward: ((...args: unknown[]) => void) | null, detailedOnly = false) =>
    (...args: unknown[]) => {
      forward?.(...args);
      if (!detailedOnly || detailed) record(level, args);
    };

  console.log = wrap('debug', isDev ? original.log : null, true);
  console.debug = wrap('debug', isDev ? original.debug : null, true);
  console.info = wrap('info', isDev ? original.info : null);
  console.warn = wrap('warn', isDev ? original.warn : null);
  console.error = wrap('error', isDev ? original.error : null);

  if (Platform.OS === 'web') return;
  const errorUtils = (global as any).ErrorUtils;
  const previousHandler = errorUtils?.getGlobalHandler?.();
  errorUtils?.setGlobalHandler?.((error: unknown, isFatal?: boolean) => {
    record('error', [`${isFatal ? 'Fatal' : 'Unhandled'} JS error:`, error]);
    previousHandler?.(error, isFatal);
  });
};