export interface ParsedCommand {
  command: string;
  args: string[];
  raw: string;
}

/**
 * uraikan pesan chat menjadi perintah.
 * Mengembalikan null jika pesan tidak diawali dengan prefix atau kosong.
 */
export function parseCommand(message: string, prefix: string): ParsedCommand | null {
  const trimmed = message.trim();
  if (!trimmed.startsWith(prefix)) return null;
  const rest = trimmed.slice(prefix.length).trim();
  if (!rest) return null;
  const tokens = rest.split(/\s+/);
  const command = tokens[0].toLowerCase();
  const args = tokens.slice(1);
  return { command, args, raw: rest };
}

/** Gabungkan argumen kembali menjadi teks (untuk judul lagu dsb.). */
export function joinArgs(args: string[]): string {
  return args.join(' ').trim();
}
