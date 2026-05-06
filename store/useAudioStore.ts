import { LiveManager } from "@/services/liveManager"
import { ConnectionState } from "@/types"
import { create } from "zustand"
import { devtools } from "zustand/middleware"

type AudioStore = {
    connectionState: ConnectionState;
    error: string | null;
    liveManagerInstance: LiveManager | null;
    connect: () => Promise<void>;
    disconnect: () => Promise<void>;
}

export const useAudioStore = create<AudioStore>()(
    devtools((set, get) => ({ 
        connectionState: ConnectionState.DISCONNECTED,
        liveManagerInstance: null,
        error: null,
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
                // @ts-expect-error {temp ignore}
                  manager =  new LiveManager({
                    onStateChange: (state) => set({
                            connectionState: state
                        }),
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
    })
))