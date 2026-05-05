import { GoogleGenAI, Modality, Session } from "@google/genai";
import { MODEL } from "@/lib/constants";

const ai = new GoogleGenAI({
  vertexai: true,
  project: process.env.GOOGLE_CLOUD_PROJECT,
  location: process.env.GOOGLE_CLOUD_LOCATION,
});

const sessions = new Map<string, Session>();

interface SessionCallbacks {
  onOpen?: () => void;
  onMessage?: (message: unknown) => void;
  onError?: (error: Error) => void;
  onClose?: (reason: { reason: string }) => void;
}

const sessionCallbacks = new Map<string, SessionCallbacks>();

export async function connectSession(
  systemInstruction?: string,
  callbacks?: SessionCallbacks
) {
  const session = await ai.live.connect({
    model: MODEL,
    config: {
      responseModalities: [Modality.AUDIO],
      systemInstruction: systemInstruction || "You are a helpful and friendly AI Assistant.",
    },
    callbacks: {
      onopen: () => {
        console.log("Session connected");
        callbacks?.onOpen?.();
      },
      onmessage: (message: unknown) => {
        console.log("Received message:", message);
        callbacks?.onMessage?.(message);
      },
      onerror: (error: Error) => {
        console.error("Session error:", error);
        callbacks?.onError?.(error);
      },
      onclose: (reason: { reason: string }) => {
        console.log("Session closed:", reason);
        callbacks?.onClose?.(reason);
      },
    },
  });

  const sessionId = `live-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  sessions.set(sessionId, session);
  
  if (callbacks) {
    sessionCallbacks.set(sessionId, callbacks);
  }
  
  Object.defineProperty(session, 'id', {
    value: sessionId,
    writable: false,
    configurable: false,
  });

  return session;
}

export function getSession(sessionId: string) {
  return sessions.get(sessionId);
}

export function getCallbacks(sessionId: string): SessionCallbacks | undefined {
  return sessionCallbacks.get(sessionId);
}

export async function sendToSession(sessionId: string, content: unknown) {
  const session = sessions.get(sessionId);
  if (!session) {
    throw new Error("Session not found");
  }
  await session.send(content);
}

export async function receiveFromSession(sessionId: string): Promise<unknown> {
  const session = sessions.get(sessionId);
  if (!session) {
    throw new Error("Session not found");
  }

  const callbacks = sessionCallbacks.get(sessionId);
  if (!callbacks?.onMessage) {
    throw new Error("No message callback registered");
  }

  return new Promise((resolve) => {
    const tempHandler = (message: unknown) => {
      callbacks.onMessage?.(message);
      resolve(message);
    };
    sessionCallbacks.set(sessionId, { ...callbacks, onMessage: tempHandler });
    setTimeout(() => {
      resolve(null);
    }, 30000);
  });
}

export function closeSession(sessionId: string) {
  const session = sessions.get(sessionId);
  if (session) {
    session.close();
    sessions.delete(sessionId);
    sessionCallbacks.delete(sessionId);
  }
}