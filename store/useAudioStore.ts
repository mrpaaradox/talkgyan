import { LiveManager } from "@/services/liveManager"
import { ConnectionState, TranscriptItem } from "@/types"
import { create } from "zustand"
import { devtools } from "zustand/middleware"

type AudioStore = {
    connectionState: ConnectionState;
    error: string | null;
    liveManagerInstance: LiveManager | null;
    isMuted: boolean;
    inputLevel: number;
    outputLevel: number;
    transcript: TranscriptItem[];
    connect: () => Promise<void>;
    disconnect: () => Promise<void>;
    toggleMute: () => void;
    setAudioLevels: (inputLevel: number, outputLevel: number) => void;
}

export const useAudioStore = create<AudioStore>()(
    devtools((set, get) => ({ 
        connectionState: ConnectionState.DISCONNECTED,
        liveManagerInstance: null,
        error: null,
        isMuted: false,
        inputLevel: 0,
        outputLevel: 0,
        transcript: [],
        setAudioLevels: (inputLevel: number, outputLevel: number) => {
            set({
                inputLevel,
                outputLevel
            })
        },
        toggleMute: () => {
            const state = get()

            const newState = !state.isMuted

            set({isMuted: newState})
            state.liveManagerInstance?.setMute(newState)

        },
        connect: async () => {
            const state= get()
            if(state.connectionState === ConnectionState.CONNECTING || state.connectionState === ConnectionState.CONNECTED){
                return
            }
            set({
                error: null,
                connectionState: ConnectionState.CONNECTING,
            })
            // check permission agaian
            try {
            await navigator.mediaDevices.getUserMedia({
                audio: true
            })    
            } catch {
                set({
                    error: "Microphone permission denied.",
                    connectionState: ConnectionState.ERROR
                })
                return;
            }
            // create live manager (singleton)
            let manager = state.liveManagerInstance;  
            if(!manager){
                try {
                manager =  new LiveManager({
                    onStateChange: (state) => set({
                            connectionState: state
                        }),
                    onTranscript: (sender, text, isPartial) => {
                       return set((state) => {
                         const newTranscript = [...state.transcript]

                        const existingIndex = newTranscript.findLastIndex((item) => {
                            return(
                                item.sender === sender && item.isPartial
                            )
                        })
                        // partial message exists
                        if(existingIndex !== -1){
                            newTranscript[existingIndex] = {
                                ...newTranscript[existingIndex],
                                text,
                                isPartial
                            }
                            return{
                                transcript: newTranscript
                            }
                        } else{
                            if(text){
                                newTranscript.push({
                                id: crypto.randomUUID(),
                                sender,
                                text,
                                isPartial
                            })
                        }
                            return{
                                transcript: newTranscript
                            }
                        }
                       })
                    },  
                    onAudioLevel: (level, type) => {
                      const currentState = get()
                      const effectiveInput = currentState.isMuted ? 0 : level
                      if (type === "input") {
                        currentState.setAudioLevels(effectiveInput, currentState.outputLevel)
                      } else {
                        currentState.setAudioLevels(currentState.inputLevel, level)
                      }
                    },
                    onError: (err) => {
                        set({
                            error: err
                        })
                    }
                  })
                  set({
                      liveManagerInstance: manager
                  })
                } catch (e) {
                  set({
                    error: e instanceof Error ? e.message : "Failed to initialize LiveManager",
                    connectionState: ConnectionState.ERROR
                  })
                  return;
                }
            }
            // create a session 
            try {
              await manager.startSession()
              set({
                connectionState: ConnectionState.CONNECTED
              })
            } catch (e) {
              set({
                error: e instanceof Error ? e.message : "Failed to connect",
                connectionState: ConnectionState.ERROR
              })
            }
        },
        disconnect: async() => {
                const state = get()
                if (state.liveManagerInstance){
                    state.liveManagerInstance?.disconnect()
                    set({
                        liveManagerInstance: undefined
                    })
                    set({
                        connectionState: ConnectionState.DISCONNECTED
                    })
                }
            }
    })
))