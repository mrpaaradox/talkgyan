import { AuthToken, GoogleGenAI } from "@google/genai";

const geminiClient = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1alpha",
});

export async function GET() {
  try {
    const expireTime = new Date(
      Date.now() + 30 * 60 * 1000,
    ).toISOString();

    const token: AuthToken =
      await geminiClient.authTokens.create({
        config: {
          uses: 1,
          expireTime: expireTime,
          newSessionExpireTime: new Date( 
            Date.now() + 1 * 60 * 1000,
          ).toISOString(),
          httpOptions: { apiVersion: "v1alpha" },
        },
      });

    return Response.json({ token });
  } catch (error) {
    console.error("Token creation failed:", error);
    return Response.json({ error: String(error) }, { status: 500 });
  }
}