// 어떤 AI를 쓸지: GEMINI_API_KEY 가 있으면 Gemini, 없고 ANTHROPIC_API_KEY 가 있으면 Claude
export function aiProvider() {
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.ANTHROPIC_API_KEY) return 'claude';
  return null;
}
export const aiEnabled = () => Boolean(aiProvider());
