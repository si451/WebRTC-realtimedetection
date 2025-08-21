"use client"

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ConnectionStatus } from '@/lib/types'
import { ProperWebRTCManager } from '@/components/ui/proper-webrtc-manager'

type Ctx = {
  sessionId: string | null
  ngrokUrl: string | null
  peer: RTCPeerConnection | null
  videoStream?: MediaStream
  connectionStatus: ConnectionStatus
  setPeer: (pc: RTCPeerConnection | null) => void
  setVideoStream: (s?: MediaStream) => void
  setConnectionStatus: (s: ConnectionStatus) => void
  appendConfidences: (vals: number[]) => void
  confHistory: number[]
}

const WebRTCContext = createContext<Ctx | undefined>(undefined)

export function WebRTCProvider({ children }: { children: React.ReactNode }) {
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [ngrokUrl, setNgrokUrl] = useState<string | null>(null)
  const [peer, setPeer] = useState<RTCPeerConnection | null>(null)
  const [videoStream, setVideoStream] = useState<MediaStream | undefined>()
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected')
  const [confHistory, setConfHistory] = useState<number[]>([])

  // Bootstrap session and ngrok URL once
  useEffect(() => {
    let cancelled = false
    const boot = async () => {
      try {
        const [uRes, sRes] = await Promise.all([
          fetch('/api/ngrok-url'),
          fetch('/api/create-session', { method: 'POST' }),
        ])
        if (!uRes.ok || !sRes.ok) return
        const u = await uRes.json()
        const s = await sRes.json()
        if (!cancelled) {
          setNgrokUrl(u.url)
          setSessionId(s.sessionId)
          try {
            localStorage.setItem('webrtc:ngrokUrl', u.url)
            localStorage.setItem('webrtc:sessionId', s.sessionId)
          } catch {}
        }
      } catch {}
    }
    boot()
    return () => { cancelled = true }
  }, [])

  const appendConfidences = useCallback((vals: number[]) => {
    if (!vals?.length) return
    setConfHistory(prev => [...prev, ...vals.map(v => Math.max(0, Math.min(1, v)))].slice(-500))
  }, [])

  const value = useMemo<Ctx>(() => ({
    sessionId, ngrokUrl, peer, videoStream, connectionStatus,
    setPeer, setVideoStream, setConnectionStatus, appendConfidences, confHistory
  }), [sessionId, ngrokUrl, peer, videoStream, connectionStatus, appendConfidences, confHistory])

  return (
    <WebRTCContext.Provider value={value}>
      {/* Keep the manager mounted globally, hidden. It auto-starts and persists. */}
      {sessionId && (
        <div style={{ display: 'none' }}>
          <ProperWebRTCManager
            onVideoStreamReceived={setVideoStream}
            onConnectionStatusChange={setConnectionStatus}
            sessionId={sessionId}
            onPeerConnection={setPeer}
            autoStart
            persistent
          />
        </div>
      )}
      {children}
    </WebRTCContext.Provider>
  )
}

export function useWebRTC() {
  const ctx = useContext(WebRTCContext)
  if (!ctx) throw new Error('useWebRTC must be used within WebRTCProvider')
  return ctx
}
