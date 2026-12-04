import pino from 'pino';
import pinoPretty from 'pino-pretty';
import { getEnv } from './env.js';

export interface LogEntry {
  level: string;
  time: string;
  msg: string;
  [key: string]: unknown;
}

const MAX_LOG_ENTRIES = 1000;

class LogBufferStream {
  entries: LogEntry[] = [];
  write(obj: unknown): void {
    const entry = typeof obj === 'string' ? JSON.parse(obj as string) : obj;
    if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
      this.entries.push(entry as LogEntry);
      if (this.entries.length > MAX_LOG_ENTRIES) this.entries.shift();
    }
  }
}

export const logBuffer = new LogBufferStream();

const streams: Array<{ stream: NodeJS.WritableStream }> = [
  { stream: logBuffer as unknown as NodeJS.WritableStream },
];

if (getEnv().NODE_ENV !== 'production') {
  const pretty = pinoPretty({
    colorize: true,
    translateTime: 'SYS:HH:MM:ss',
    ignore: 'pid,hostname',
    messageKey: 'msg',
  } as unknown as Record<string, unknown>);
  streams.push({ stream: pretty as unknown as NodeJS.WritableStream });
}

export const logger = pino(
  { level: getEnv().LOG_LEVEL, base: { pid: process.pid } },
  // @ts-ignore — pino.multistream is available in pino v9
  pino.multistream(streams)
);

export type Logger = typeof logger;
