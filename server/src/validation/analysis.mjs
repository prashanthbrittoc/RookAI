import { z } from 'zod';

export const analyzeSchema = z.object({
  username: z.string().trim().min(3).max(25),
  gameId: z.string().regex(/^\d{1,20}$/, 'gameId must be numeric'),
  archive: z.string().regex(/^\d{4}\/\d{2}$/, 'archive must look like 2026/11'),
});
