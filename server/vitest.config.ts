import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'tests/reminders.test.ts',
      'tests/catalog.test.ts',
      'tests/catalogLookup.test.ts',
    ],
  },
});
