import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

describe('Source code hygiene', () => {
  it('has no console.log calls (they leak tokens, secrets and user data into the logs)', () => {
    const srcDir = join(__dirname, '..');

    const files = (readdirSync(srcDir, { recursive: true }) as string[]).filter(
      (file) => file.endsWith('.ts') && !file.endsWith('.spec.ts'),
    );

    const offenders = files.filter((file) =>
      /console\.log\(/.test(readFileSync(join(srcDir, file), 'utf8')),
    );

    // On failure Jest prints the list of files that still log.
    expect(offenders).toEqual([]);
  });
});
