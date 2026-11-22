export function symptomHead(title: string, description: string) {
  return { meta: [
    { title: `${title} · SYMPTOM` },
    { name: 'description', content: description },
    { property: 'og:title', content: `${title} · SYMPTOM` },
    { property: 'og:description', content: description },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] };
}