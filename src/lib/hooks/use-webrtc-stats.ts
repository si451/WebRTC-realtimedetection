"use client"

import { useEffect, useMemo, useRef, useState } from "react"

export interface WebRTCStatsSample {
  timestamp: number // ms
  rttMs: number
  jitterMs: number
  packetLossPct: number
  fps: number
  uplinkMbps: number
  downlinkMbps: number
}

export interface WebRTCStatsState {
  current?: WebRTCStatsSample
  history: WebRTCStatsSample[]
}

// Collects real WebRTC stats from a RTCPeerConnection at ~1s interval
export function useWebRTCStats(pc?: RTCPeerConnection | null, maxPoints = 60): WebRTCStatsState {
  const [history, setHistory] = useState<WebRTCStatsSample[]>([])
  const lastRef = useRef<{
    ts: number
    bytesSent: number
    bytesReceived: number
    framesDecoded?: number
  } | undefined>(undefined)

  useEffect(() => {
    if (!pc) {
      setHistory([])
  lastRef.current = undefined
      return
    }
    let cancelled = false
    const interval = setInterval(async () => {
      try {
        const now = performance.now()
        const stats = await pc.getStats()
        let rttSec = 0
        let jitterSec = 0
        let packetsLost = 0
        let packetsRecv = 0
        let bytesSent = 0
        let bytesReceived = 0
        let framesDecoded = 0

        stats.forEach((report) => {
          if (report.type === 'candidate-pair' && (report as any).state === 'succeeded' && (report as any).nominated) {
            rttSec = (report as any).currentRoundTripTime ?? rttSec
          }
          if (report.type === 'inbound-rtp' && (report as any).kind === 'video') {
            jitterSec = (report as any).jitter ?? jitterSec
            packetsLost = (report as any).packetsLost ?? packetsLost
            packetsRecv = (report as any).packetsReceived ?? packetsRecv
            framesDecoded = (report as any).framesDecoded ?? framesDecoded
            bytesReceived += (report as any).bytesReceived ?? 0
          }
          if (report.type === 'outbound-rtp' && (report as any).kind === 'video') {
            bytesSent += (report as any).bytesSent ?? 0
          }
        })

        const prev = lastRef.current
        let fps = 0
        let uplinkMbps = 0
        let downlinkMbps = 0
        if (prev) {
          const dtSec = Math.max(0.001, (now - prev.ts) / 1000)
          uplinkMbps = ((bytesSent - prev.bytesSent) * 8) / 1e6 / dtSec
          downlinkMbps = ((bytesReceived - prev.bytesReceived) * 8) / 1e6 / dtSec
          if (framesDecoded && prev.framesDecoded !== undefined) {
            fps = (framesDecoded - prev.framesDecoded) / dtSec
          }
        }
        lastRef.current = { ts: now, bytesSent, bytesReceived, framesDecoded }

        const packetLossPct = packetsRecv > 0 ? (packetsLost / (packetsLost + packetsRecv)) * 100 : 0
        const sample: WebRTCStatsSample = {
          timestamp: Date.now(),
          rttMs: rttSec * 1000,
          jitterMs: jitterSec * 1000,
          packetLossPct,
          fps,
          uplinkMbps,
          downlinkMbps,
        }
        if (!cancelled) {
          setHistory((prevHist) => {
            const next = [...prevHist, sample]
            return next.slice(-maxPoints)
          })
        }
      } catch (e) {
        // ignore sampling errors
      }
    }, 1000)

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [pc, maxPoints])

  const current = useMemo(() => history[history.length - 1], [history])
  return { current, history }
}

export function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

export function p95(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const idx = Math.floor(0.95 * (sorted.length - 1))
  return sorted[idx]
}
