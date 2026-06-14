export function isAdviseAIAvailable(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}
