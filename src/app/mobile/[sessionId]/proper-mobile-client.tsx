"use client"

import React, { useRef, useEffect, useCallback, useState } from 'react';
import {
    getCameraStream,
    createWebRTCConnection,
    addVideoTrack,
    createOffer,
    stopStreaming as stopStreamUtil
} from '@/lib/webrtc-logic';

interface ProperMobileClientProps {
  sessionId: string;
}

const POLLING_INTERVAL = 2000;

export default function ProperMobileClient({ sessionId }: ProperMobileClientProps) {
    const [isStreaming, setIsStreaming] = useState(false);
    const [connectionStatus, setConnectionStatus] = useState<string>('idle');
    const [error, setError] = useState<string>('');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  const pollingInterval = useRef<NodeJS.Timeout | null>(null);

  // Reuse globals across hot reloads/remounts to avoid camera stop
  const getGlobal = () => (typeof window !== 'undefined' ? (window as any) : {});
  const saveGlobal = (pcVal: RTCPeerConnection | null, streamVal: MediaStream | null) => {
    const g = getGlobal();
    g.__mobilePc = pcVal ?? null;
    g.__mobileStream = streamVal ?? null;
  };

    const stopPolling = useCallback(() => {
        if (pollingInterval.current) {
            clearInterval(pollingInterval.current);
            pollingInterval.current = null;
        }
    }, []);

  const pollForAnswer = useCallback(async () => {
    if (!pc.current) return;

        try {
            const response = await fetch(`/api/connection-request?sessionId=${sessionId}&role=mobile`);
            const data = await response.json();

            if (data.answer) {
                console.log("📱 MOBILE: Answer received");
                await pc.current.setRemoteDescription(new RTCSessionDescription(data.answer));
                setConnectionStatus('connected');
        // Keep polling for ICE candidates even after connected
            }

            if (data.candidates && data.candidates.length > 0) {
                console.log(`📱 MOBILE: Received ${data.candidates.length} ICE candidates`);
                for (const candidate of data.candidates) {
                    await pc.current.addIceCandidate(new RTCIceCandidate(candidate));
                }
            }
    } catch (e) {
      console.error("❌ MOBILE: Error polling for answer:", e);
        }
    }, [sessionId]);

  const startStreaming = useCallback(async () => {
        try {
            setError('');
            setIsStreaming(true);
            setConnectionStatus('connecting');

      // Reuse existing stream if present (prevents camera shutdown on remount)
      const g = getGlobal();
      const existingStream: MediaStream | null = g.__mobileStream || null;
      const stream = existingStream ?? await getCameraStream();
      setLocalStream(stream);

      // Guard against duplicate PC creation
      if (pc.current && (pc.current.connectionState === 'connected' || pc.current.signalingState !== 'closed')) {
        console.log('📱 MOBILE: PeerConnection already active, skipping new creation');
        return;
      }

      const newPc = createWebRTCConnection(
                (candidate) => { // onIceCandidate
          console.log("📡 MOBILE: Sending ICE candidate");
                    fetch('/api/connection-request', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            sessionId,
                            type: 'ice-candidate',
                            sender: 'mobile',
                            payload: candidate.toJSON(),
                        }),
                    });
                },
                () => { /* onTrack, Mobile only sends tracks */ }
            );
            pc.current = newPc;
      saveGlobal(pc.current, stream);

      // Monitor connection state closely
      newPc.oniceconnectionstatechange = () => {
        const state = newPc.iceConnectionState;
        console.log('📶 MOBILE: ICE state =', state);
        if (state === 'connected') setConnectionStatus('connected');
        if (state === 'failed' || state === 'disconnected') setConnectionStatus('connecting');
      };
      newPc.onconnectionstatechange = () => {
        const state = newPc.connectionState;
        console.log('🔌 MOBILE: PC state =', state);
        if (state === 'connected') setConnectionStatus('connected');
        if (state === 'failed' || state === 'disconnected') setConnectionStatus('connecting');
      };

            addVideoTrack(newPc, stream);
            const offer = await createOffer(newPc);

            console.log("📱 MOBILE: Sending offer");
            await fetch('/api/connection-request', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sessionId,
                    type: 'offer',
                    payload: offer,
                }),
            });

            pollingInterval.current = setInterval(pollForAnswer, POLLING_INTERVAL);

        } catch (err) {
            console.error('❌ PROPER MOBILE: Streaming failed:', err);
            setError(err instanceof Error ? err.message : 'Unknown error');
            setIsStreaming(false);
            setConnectionStatus('error');
        }
    }, [sessionId, pollForAnswer]);

  const stopStreaming = useCallback(() => {
        console.log('🛑 PROPER MOBILE: Stopping stream');
        stopPolling();
        if (localStream) {
            stopStreamUtil(localStream);
        }
        setLocalStream(null);

        if (pc.current) {
            pc.current.close();
            pc.current = null;
        }

    // Clear globals
    saveGlobal(null, null);

        setIsStreaming(false);
        setConnectionStatus('idle');
    }, [localStream, stopPolling]);

  // On mount, reuse any existing PC/stream to avoid camera shutdown during HMR/remounts
  useEffect(() => {
    const g = getGlobal();
    const existingPc: RTCPeerConnection | null = g.__mobilePc || null;
    const existingStream: MediaStream | null = g.__mobileStream || null;
    if (existingPc || existingStream) {
      console.log('♻️ MOBILE: Reusing existing stream/PC');
      if (existingStream) setLocalStream(existingStream);
      if (existingPc) pc.current = existingPc;
      setIsStreaming(true);
      setConnectionStatus('connecting');
      if (!pollingInterval.current) {
        pollingInterval.current = setInterval(pollForAnswer, POLLING_INTERVAL);
      }
    }
    return () => {
      // Do not stop camera on unmount; keep it alive for remounts
      stopPolling();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

    return (
        <div className="min-h-screen bg-slate-900 text-white p-4">
          <div className="max-w-md mx-auto space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-bold mb-2">� Mobile Camera</h1>
              <p className="text-slate-400">Session ID: {sessionId}</p>
            </div>
    
            {localStream && (
              <div className="bg-black rounded-lg overflow-hidden aspect-video">
                <video
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                  ref={(video) => {
                    if (video) video.srcObject = localStream
                  }}
                />
              </div>
            )}
    
            <div className="bg-slate-800 p-4 rounded-lg">
              <h3 className="text-lg font-semibold mb-2">Status</h3>
              <div className="space-y-2 text-sm capitalize">
                {connectionStatus}
              </div>
            </div>
    
            <div className="flex space-x-4">
              {!isStreaming ? (
                <button
                  onClick={startStreaming}
                  className="flex-1 bg-green-600 hover:bg-green-700 px-4 py-2 rounded font-medium"
                >
                  Start Streaming
                </button>
              ) : (
                <button
                  onClick={stopStreaming}
                  className="flex-1 bg-red-600 hover:bg-red-700 px-4 py-2 rounded font-medium"
                >
                  Stop Streaming
                </button>
              )}
            </div>
    
            {error && (
              <div className="bg-red-900/50 border border-red-500 p-3 rounded text-red-200">
                Error: {error}
              </div>
            )}
          </div>
        </div>
      )
}
