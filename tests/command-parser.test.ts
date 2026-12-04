import { describe, it, expect } from 'vitest';
import { parseCommand, joinArgs } from '../src/commands/parser.js';

describe('parseCommand', () => {
  const prefix = '!';

  it('menguraikan perintah !play dengan argumen judul lagu', () => {
    const result = parseCommand('!play Bodas danra', prefix);
    expect(result).toEqual({
      command: 'play',
      args: ['Bodas', 'danra'],
      raw: 'play Bodas danra',
    });
  });

  it('menguraikan perintah tanpa argumen (!skip)', () => {
    const result = parseCommand('!skip', prefix);
    expect(result).toEqual({ command: 'skip', args: [], raw: 'skip' });
  });

  it('mengembalikan null untuk pesan bukan perintah', () => {
    expect(parseCommand('hallo semuanya', prefix)).toBeNull();
    expect(parseCommand('', prefix)).toBeNull();
    expect(parseCommand('!', prefix)).toBeNull();
    expect(parseCommand('!   ', prefix)).toBeNull();
  });

  it('mengabaikan huruf besar/kecil pada nama perintah', () => {
    const result = parseCommand('!PLAY Judul Lagu', prefix);
    expect(result?.command).toBe('play');
  });

  it('memisahkan argumen dengan spasi berlebih', () => {
    const result = parseCommand('!play   Judul   Lagu   ', prefix);
    expect(result?.args).toEqual(['Judul', 'Lagu']);
  });
});

describe('joinArgs', () => {
  it('menggabungkan argumen menjadi teks judul', () => {
    expect(joinArgs(['Bodas', 'danra'])).toBe('Bodas danra');
    expect(joinArgs([])).toBe('');
    expect(joinArgs(['Judul'])).toBe('Judul');
  });
});
