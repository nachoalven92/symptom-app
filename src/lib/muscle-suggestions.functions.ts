import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { suggestMuscleAreas } from './muscle-suggestions.server';

export const getMuscleSuggestions = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => z.object({
    description: z.string().trim().min(1).max(1200),
    lang: z.enum(['es', 'en']),
  }).parse(input))
  .handler(async ({ data }) => suggestMuscleAreas(data.description, data.lang));