import { createPCMBlob } from "@/lib/audioUtils";
import { INPUT_SAMPLE_RATE, OUTPUT_SAMPLE_RATE } from "@/lib/constants";
import {
  Session,
} from "@google/genai";

const API_BASE = "/api/live";

export class LiveManager {
    
    private sessionId: string | null = null;
    private activeSession: Session | null = null;
    private inputAudioContext: AudioContext | null = null
    private outputAudioContext: AudioContext | null = null
    private outputNode: GainNode | null = null
    private mediaStream: MediaStream | null = null
    private workletNode: AudioWorkletNode | null = null
    private inputSource: MediaStreamAudioSourceNode | null = null

    constructor(){
        // No direct Gemini connection - uses API routes now
    } 

    async startSession(){
        try {
            const res = await fetch(`${API_BASE}/connect`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    systemInstruction: "You are a helpful and friendly AI Assistant."
                })
            });

            if (!res.ok) {
                throw new Error(`Failed to connect: ${res.statusText}`);
            }

            const { sessionId } = await res.json();
            this.sessionId = sessionId;
            console.log("Session started:", this.sessionId);

        } catch (e) {
            console.error("startSession error:", e);
            throw e;
        }

        this.inputAudioContext = new AudioContext({
            sampleRate: INPUT_SAMPLE_RATE
        })
        this.outputAudioContext = new AudioContext({
            sampleRate: OUTPUT_SAMPLE_RATE
        })

        if(this.inputAudioContext.state === "suspended"){
            this.inputAudioContext.resume()
        }

        if(this.outputAudioContext.state === "suspended"){
            this.outputAudioContext.resume()
        }

        this.outputNode = this.outputAudioContext.createGain()
        this.outputNode.connect(this.outputAudioContext.destination)

        await this.inputAudioContext.audioWorklet.addModule("/worklets/mic-processor.js")

        this.workletNode = new AudioWorkletNode(this.inputAudioContext,"mic-processor")
        this.workletNode.connect(this.inputAudioContext.destination)

        this.workletNode.port.onmessage = (event) => {
            const pcmBlob = createPCMBlob(event.data as Float32Array)

            this.activeSession?.sendRealtimeInput({
                audio:pcmBlob
            })
        }
        
        this.mediaStream = await navigator.mediaDevices.getUserMedia({
            audio: {
                sampleRate: INPUT_SAMPLE_RATE,
                channelCount: 1,
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true
            }
        })

        this.inputSource = this.inputAudioContext.createMediaStreamSource(this.mediaStream)
        this.inputSource.connect(this.workletNode)

        console.log("session: ", this.sessionId);
    }

    async sendContent(content: unknown) {
        if (!this.sessionId) {
            throw new Error("No active session");
        }

        await fetch(`${API_BASE}/send`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                sessionId: this.sessionId,
                content
            })
        });
    }

    async receiveMessage(): Promise<unknown> {
        if (!this.sessionId) {
            throw new Error("No active session");
        }

        const res = await fetch(`${API_BASE}/receive`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                sessionId: this.sessionId
            })
        });

        const data = await res.json();
        return data.message;
    }
}