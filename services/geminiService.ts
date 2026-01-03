
import { GoogleGenAI, Type } from "@google/genai";
import { EstimationResult, EstimatorState } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function fetchRewardEstimate(state: EstimatorState): Promise<EstimationResult> {
  const isGitHubLink = state.description.toLowerCase().includes('github.com');
  
  // Use Gemini 3 for complex reasoning and search grounding if a link is present
  const modelName = 'gemini-3-flash-preview';
  
  const prompt = isGitHubLink 
    ? `You are a high-level software engineering consultant. Analyze the following GitHub repository link to provide a hyper-accurate bounty estimate.
       
       TARGET URL: "${state.description}"
       
       REQUIRED DEEP SCAN TASKS:
       1. REPOSITORY STRUCTURE: Map the directory tree, identifying the primary tech stack, complexity of the build system, and modularity of the code.
       2. COMMIT HISTORY: Analyze recent development activity, commit frequency, and the average complexity of PRs to understand codebase volatility.
       3. ISSUE TRACKER: Review open and closed issues to identify technical debt, difficulty of bug fixes, and the quality of developer discussions.
       
       CONTEXT OVERRIDES: 
       - Explicit Complexity: ${state.complexity || 'Auto-detect'}
       - Explicit Project Type: ${state.projectType || 'Auto-detect'}
       
       OUTPUT: 
       - A data-driven bounty estimate (Min/Max USD).
       - Time requirement estimate.
       - A detailed 'Deep Scan' explanation that summarizes the repository's health, architecture, and developer friction points.`
    : `Estimate a fair bounty reward and time requirement for the following software task:
       
       Description: "${state.description}"
       Complexity: ${state.complexity || 'Not specified'}
       Project Type: ${state.projectType || 'Not specified'}
       
       Please consider current market rates for high-quality professional software development.`;

  const config: any = {
    responseMimeType: "application/json",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        bountyMin: { type: Type.NUMBER },
        bountyMax: { type: Type.NUMBER },
        timeMin: { type: Type.NUMBER },
        timeMax: { type: Type.NUMBER },
        confidenceScore: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
        explanation: { type: Type.STRING },
        similarBounties: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        },
        suggestedTiers: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              range: { type: Type.STRING },
              reason: { type: Type.STRING }
            }
          }
        }
      },
      required: ['bountyMin', 'bountyMax', 'timeMin', 'timeMax', 'confidenceScore', 'explanation']
    }
  };

  // Only add googleSearch if we have a URL to ground the search on
  if (isGitHubLink) {
    config.tools = [{ googleSearch: {} }];
  }

  const response = await ai.models.generateContent({
    model: modelName,
    contents: prompt,
    config: config
  });

  try {
    return JSON.parse(response.text.trim()) as EstimationResult;
  } catch (error) {
    console.error("Failed to parse AI response", error);
    throw new Error("Analysis failed. The repository might be private or the URL is invalid.");
  }
}
