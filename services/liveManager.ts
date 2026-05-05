import { MODEL } from "@/lib/constants";
import { GoogleGenAI, Modality, Session } from "@google/genai";
  
// const project = process.env.GOOGLE_CLOUD_PROJECT;

export class LiveManager {
    
    private ai: GoogleGenAI;
    private activeSession: Session | null = null;

    constructor(){
        const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
        const project = process.env.NEXT_PUBLIC_GOOGLE_CLOUD_PROJECT;
        const location = process.env.NEXT_PUBLIC_GOOGLE_CLOUD_LOCATION;
        
        if (!apiKey) {
          throw new Error(
            "Missing NEXT_PUBLIC_GEMINI_API_KEY. Add it to your env and restart the dev server."
          );
        }

        this.ai = new GoogleGenAI({
            vertexai: true,
            project: project,
            location: location,
            apiKey: apiKey,
        })
    } 

async startSession(){
        try {
        this.activeSession = await this.ai.live.connect({
          model: MODEL,
          config: {
              responseModalities: [Modality.AUDIO],
              systemInstruction: "You are a helpful and friendly AI Assistant."
          },
          callbacks: {
            onopen: () => console.log("Connected to Gemini Live API"),
            onmessage:(message) => {
              console.log("message: ", message);
            },
            onerror: (e) => console.error("Error", e.message),
            onclose: (e) => console.log("Closed: ", e.reason),
          }
        })
        console.log("Starting this session ", this.activeSession);
        } catch (e) {
            console.error("startSession error:", e);
            throw e;
        }
        console.log("session: ", this.activeSession);
    }
}