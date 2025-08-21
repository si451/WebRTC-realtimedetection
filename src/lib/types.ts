export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface DeviceInfo {
  id: string;
  name: string;
  userAgent: string;
  screenSize: { width: number; height: number };
  connectionTime: Date;
  ipAddress?: string;
}

export interface ConnectionQuality {
  latency: number;
  bandwidth: number;
  packetLoss: number;
  signalStrength: 'excellent' | 'good' | 'fair' | 'poor';
}

export interface Detection {
  id: string;
  class_name: string;
  confidence: number;
  bbox: [number, number, number, number];
  capture_ts: number;
  frame_id: number;
  metadata?: {
    [key: string]: any;
  };
}

export interface VideoStreamStats {
  fps: number;
  latency: number;
  bandwidth: number;
  resolution: {
    width: number;
    height: number;
  };
}
