import { AVAILABLE_LANGUAGES, AVAILABLE_PROFICIENCY_LEVELS, AVAILABLE_TOPICS, AVAILABLE_VOICES } from "@/lib/constants"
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
    selectedLanguage: string;
    selectedProficiencyLevel: string;
    selectedTopic: string;
    selectedAssistanceVoice: string;

    setSelectedLanguage: (lang:string) => void;
    setSelectedProficiencyLevel: (prof:string) => void;
    setSelectedTopic: (topic: string) => void;
    setSelectedAssistanceVoice: (voice:string) => void;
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
        selectedLanguage: AVAILABLE_LANGUAGES[0].code, 
        selectedProficiencyLevel: AVAILABLE_PROFICIENCY_LEVELS[0].label,
        selectedTopic: AVAILABLE_TOPICS[0],
        selectedAssistanceVoice: AVAILABLE_VOICES[0].name,
        setSelectedLanguage: (lang:string) => {
            set({
                selectedLanguage: lang
            })
        },
        setSelectedProficiencyLevel: (prof:string) => {
            set({
                selectedProficiencyLevel: prof
            })
        },
        setSelectedTopic: (topic: string) => {
            set({
                selectedTopic: topic
            })
        },
        setSelectedAssistanceVoice: (voice:string) => {
            set({
                selectedAssistanceVoice: voice
            })
        },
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
            // get ephemeral token
            const state= get()
            const response = await fetch("/api/token")
            if(!response.ok){
                set({
                    error: "failed to generate token"
                })
                return
            }
            const { token } = await response.json()

            if(state.connectionState === ConnectionState.CONNECTING || state.connectionState === ConnectionState.CONNECTED){
                return
            }
            set({
                error: null,
                connectionState: ConnectionState.CONNECTING,
            })
            // check permission again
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
                    },    
                  },
                  token.name,
                );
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
            const selectedLang = AVAILABLE_LANGUAGES.find((l) => l.code === state.selectedLanguage)
              await manager.startSession({
                selected_assistant_voice: state.selectedAssistanceVoice,
                selected_language_code: selectedLang?.code || "en-US",
                selected_language_name: selectedLang?.name || "English",
                selected_language_region: selectedLang?.region || "US",
                description: state.selectedTopic,
                selected_topic: state.selectedTopic,
                selected_proficient_level: state.selectedProficiencyLevel,
              })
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