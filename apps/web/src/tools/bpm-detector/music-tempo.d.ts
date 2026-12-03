declare module "music-tempo" {
  export interface MusicTempoParams {
    bufferSize?: number;
    hopSize?: number;
    timeStep?: number;
    decayRate?: number;
    peakFindingWindow?: number;
    meanWndMultiplier?: number;
    peakThreshold?: number;
    widthTreshold?: number;
    maxIOI?: number;
    minIOI?: number;
    maxTempos?: number;
    minBeatInterval?: number;
    maxBeatInterval?: number;
    initPeriod?: number;
  }

  export default class MusicTempo {
    constructor(audioData: Float32Array, params?: MusicTempoParams);
    tempo: string | number;
    beats: number[];
    bestAgent?: { score: number };
  }
}
