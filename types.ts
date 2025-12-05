export enum ProjectionType {
  VR180 = '180',
  VR360 = '360',
}

export enum StereoMode {
  MONO = 'MONO',
  SBS = 'SBS', // Side-by-Side
  OU = 'OU',   // Over-Under (Top-Bottom)
}

export interface VideoState {
  url: string | null;
  name: string | null;
  isPlaying: boolean;
  duration: number;
  currentTime: number;
  volume: number;
  isMuted: boolean;
  isBuffering: boolean;
}

export interface PlayerSettings {
  projection: ProjectionType;
  stereoMode: StereoMode;
  fov: number;
}
