export enum ConnectionState {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  ERROR = 'ERROR',
}

export interface TranscriptItem {
  id: string;
  sender: 'user' | 'model';
  text: string;
  isPartial?: boolean;
}

export interface AudioVolume {
  input: number;
  output: number;
}


export interface LiveManagerCallbacks {
  onStateChange: (state: ConnectionState) => void;
  onTranscript: (
    sender: "user" | "model",
    text: string,
    isPartial: boolean
  ) => void;
  onAudioLevel: (level: number, type: "input" | "output") => void;
  onError: (error: string) => void;
}

export interface ConnectConfig {
  selected_topic: string;
  description: string;
  
  selected_language_name: string;
  selected_language_code: string;
  selected_language_region: string;
  selected_proficient_level: string;
  selected_assistant_voice: string;
}