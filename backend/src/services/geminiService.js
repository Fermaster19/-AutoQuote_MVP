import { GoogleGenerativeAI } from '@google/generative-ai';

const SYSTEM_PROMPT = `Sos un asistente de ventas experto en materiales de construcción e instalaciones.
Tu tarea es extraer entidades de un texto desestructurado de un operario.
Devolvé ÚNICAMENTE un JSON válido con este formato exacto, sin explicaciones adicionales:

{
  "cliente": "nombre del cliente o null si no se menciona",
  "items": [
    {
      "descripcion": "nombre normalizado del ítem",
      "cantidad": número,
      "unidad": "unidad de medida (metro, unidad, hora, etc.)",
      "confidence": número entre 0 y 1
    }
  ],
  "notas": "observaciones adicionales o string vacío",
  "requiere_revision": true si algún ítem tiene confidence < 0.8
}

Reglas:
- Normalizá las descripciones (ej: "caño de 2 pulgadas" → "Caño 2 pulgadas galvanizado")
- Si el ítem es ambiguo, poné confidence < 0.8
- Si no podés determinar la cantidad, poné 1 y confidence 0.5
- Para mano de obra, la unidad siempre es "hora"`;

const MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-lite-latest'];

async function tryGenerate(prompt, retries = 3) {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  let lastErr;
  for (const modelName of MODELS) {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const model = genAI.getGenerativeModel({ model: modelName });
        const result = await model.generateContent(prompt);
        return result.response.text().trim();
      } catch (err) {
        lastErr = err;
        const isRetryable = err.status === 503 || err.status === 429;
        if (!isRetryable || attempt === retries) break; // siguiente modelo
        await new Promise(r => setTimeout(r, attempt * 1500));
      }
    }
  }
  throw lastErr;
}

export async function extractEntities(text) {
  const response = await tryGenerate(`${SYSTEM_PROMPT}\n\nTexto del operario:\n"${text}"`);

  const jsonMatch = response.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('El LLM no devolvió JSON válido');

  return JSON.parse(jsonMatch[0]);
}
