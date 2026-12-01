export const useServerFn = <T,>(fn: T): T => fn;

export const getMuscleSuggestions = async ({
  data,
}: {
  data: { description: string; lang: 'es' | 'en' };
}) => ({
  areas: [] as string[],
  error:
    data.lang === 'es'
      ? 'Las sugerencias por IA no están disponibles sin servidor. Puedes elegir la zona de la lista.'
      : 'AI suggestions are not available offline. You can choose an area from the list.',
});
