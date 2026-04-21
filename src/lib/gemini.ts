import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function getSurvivalTip(context: string) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `You are an AI survival guide in a post-biological war Amazon. 
      The survivor is currently in this situation: "${context}". 
      Provide a short, 1-sentence survival tip or observation about the environment. 
      Keep it atmospheric and in Portuguese.`,
      config: {
        maxOutputTokens: 60,
        temperature: 0.7,
      },
    });
    return response.text?.trim() || "Fique atento aos sons das copas das árvores.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "O silêncio é seu único aliado agora.";
  }
}

export async function getBestiaryEntry(creature: string) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Describe a mutated version of this creature in a post-war Amazon: "${creature}".
      Focus on biological mutations, bioluminescence, or tactical changes. 
      Provide a short, scientific-sounding but scary description in Portuguese.`,
      config: {
        maxOutputTokens: 100,
        temperature: 0.8,
      },
    });
    return response.text?.trim();
  } catch (error) {
    return null;
  }
}
