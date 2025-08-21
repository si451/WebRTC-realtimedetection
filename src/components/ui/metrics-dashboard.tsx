"use client"

import React, { useState, useEffect, useRef, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar
} from "recharts"
import { 
  Activity, 
  Wifi, 
  Zap, 
  Download, 
  Upload, 
  Eye, 
  Gauge,
  TrendingUp,
  TrendingDown,
  Minus,
  Download as DownloadIcon
} from "lucide-react"
import { useWebRTCStats, median as medianFn, p95 as p95Fn, WebRTCStatsState } from "@/lib/hooks/use-webrtc-stats"

interface MetricsData {
  latency: {
    median: number
    p95: number
    server: number
    network: number
  }
  fps: {
    current: number
    average: number
    processed: number
    dropped: number
  }
  bandwidth: {
    uplink: number
    downlink: number
  }
  detection: {
    confidence: number[]
    avgConfidence: number
  }
  connection: {
    quality: "excellent" | "good" | "fair" | "poor"
    rtt: number
    jitter: number
    packetLoss: number
  }
  timestamp: number
}

interface MetricsDashboardProps {
  onExportMetrics?: (data: MetricsData[]) => void
  pc?: RTCPeerConnection | null
  confHistory?: number[]
  sessionId?: string | null
}

export default function MetricsDashboard({ onExportMetrics, pc, confHistory = [], sessionId }: MetricsDashboardProps) {
  const MAX_POINTS = 2000
  const [metricsHistory, setMetricsHistory] = useState<MetricsData[]>([])
  const [currentMetrics, setCurrentMetrics] = useState<MetricsData | null>(null)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const webrtcStats: WebRTCStatsState = useWebRTCStats(pc)
  const processedFramesRef = useRef<number>(0)
  const lastPersistKeyRef = useRef<string | null>(null)

  // Load and merge from localStorage on mount/session change
  useEffect(() => {
    if (typeof window === 'undefined') return
    const defaultKey = 'metrics:default'
    const sessionKey = sessionId ? `metrics:${sessionId}` : null
    try {
      const parse = (raw: string | null) => (raw ? (JSON.parse(raw) as MetricsData[]) : [])
      const defArr = parse(localStorage.getItem(defaultKey))
      const sesArr = parse(sessionKey ? localStorage.getItem(sessionKey) : null)

      // Merge and de-duplicate by timestamp, keep chronological order
      const mergedMap = new Map<number, MetricsData>()
      ;[...defArr, ...sesArr].forEach(m => {
        if (!mergedMap.has(m.timestamp)) mergedMap.set(m.timestamp, m)
      })
      const merged = Array.from(mergedMap.values()).sort((a, b) => a.timestamp - b.timestamp)
      const trimmed = merged.slice(-MAX_POINTS)

      if (trimmed.length) {
        setMetricsHistory(trimmed)
        setCurrentMetrics(trimmed[trimmed.length - 1])
        processedFramesRef.current = trimmed[trimmed.length - 1]?.fps.processed ?? 0
      }

      // If we now have a session key, migrate default store into the session store and clear default
      if (sessionKey) {
        if (defArr.length) {
          localStorage.setItem(sessionKey, JSON.stringify(trimmed))
          localStorage.removeItem(defaultKey)
          lastPersistKeyRef.current = sessionKey
        } else {
          // no default data; remember the session key for subsequent persists
          lastPersistKeyRef.current = sessionKey
        }
      } else {
        lastPersistKeyRef.current = defaultKey
      }
    } catch {}
  }, [sessionId])

  // Persist to localStorage when history updates
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!metricsHistory.length) return
    const key = sessionId ? `metrics:${sessionId}` : 'metrics:default'
    try {
      localStorage.setItem(key, JSON.stringify(metricsHistory))
      lastPersistKeyRef.current = key
    } catch {}
  }, [metricsHistory, sessionId])

  // Simulate real-time metrics updates when no pc is provided
  useEffect(() => {
    // If we have a peer connection and stats, derive metrics from real data
    if (pc) {
      // Stop any simulation interval
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
      return
    }

    const generateMetrics = (): MetricsData => {
      const now = Date.now()
      const baseLatency = 45 + Math.random() * 15
      const networkJitter = (Math.random() - 0.5) * 10
      
      return {
        latency: {
          median: baseLatency + networkJitter,
          p95: baseLatency + networkJitter + 20 + Math.random() * 30,
          server: 15 + Math.random() * 10,
          network: baseLatency - 15 + networkJitter
        },
        fps: {
          current: 28 + Math.random() * 4,
          average: 29.2 + (Math.random() - 0.5) * 0.8,
          processed: Math.floor(2800 + Math.random() * 200),
          dropped: Math.floor(Math.random() * 50)
        },
        bandwidth: {
          uplink: 1200 + Math.random() * 800,
          downlink: 800 + Math.random() * 400
        },
        detection: {
          confidence: Array.from({ length: 10 }, () => 0.6 + Math.random() * 0.4),
          avgConfidence: 0.82 + (Math.random() - 0.5) * 0.1
        },
        connection: {
          quality: Math.random() > 0.8 ? "excellent" : Math.random() > 0.6 ? "good" : Math.random() > 0.3 ? "fair" : "poor",
          rtt: 20 + Math.random() * 40,
          jitter: Math.random() * 5,
          packetLoss: Math.random() * 2
        },
        timestamp: now
      }
    }

  const updateMetrics = () => {
      const newMetrics = generateMetrics()
      setCurrentMetrics(newMetrics)
      setMetricsHistory(prev => {
    const updated = [...prev, newMetrics]
    return updated.slice(-MAX_POINTS)
      })
    }

    // Initial update
    updateMetrics()

    // Set up interval for real-time updates
    intervalRef.current = setInterval(updateMetrics, 1000)

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [pc])

  // Transform real WebRTC stats into dashboard metrics
  useEffect(() => {
    if (!pc || webrtcStats.history.length === 0) return

    const hist = webrtcStats.history
    const now = Date.now()
    const rtts = hist.map(h => h.rttMs).filter(n => Number.isFinite(n))
    const median = medianFn(rtts)
    const p95 = p95Fn(rtts)

    // Accumulate processed frames approximately
    const last = hist[hist.length - 1]
    const processedInc = Math.max(0, Math.round(last.fps))
    processedFramesRef.current += processedInc

    const detAvg = confHistory.length
      ? confHistory.reduce((s, c) => s + c, 0) / confHistory.length
      : 0.8
    const detSlice = confHistory.slice(-10)

    const current: MetricsData = {
      latency: {
        median: median || last.rttMs || 0,
        p95: p95 || last.rttMs || 0,
        server: 0,
        network: last.rttMs || 0,
      },
      fps: {
        current: Math.max(0, last.fps || 0),
        average: Math.max(0, hist.reduce((s, h) => s + (h.fps || 0), 0) / hist.length),
        processed: processedFramesRef.current,
        dropped: 0,
      },
      bandwidth: {
        uplink: (last.uplinkMbps || 0) * 1000, // kbps for legacy division in chart
        downlink: (last.downlinkMbps || 0) * 1000,
      },
      detection: {
        confidence: detSlice.length ? detSlice : Array.from({ length: 10 }, () => detAvg),
        avgConfidence: detAvg,
      },
      connection: {
        quality: last.rttMs < 60 ? 'excellent' : last.rttMs < 100 ? 'good' : last.rttMs < 200 ? 'fair' : 'poor',
        rtt: last.rttMs || 0,
        jitter: last.jitterMs || 0,
        packetLoss: last.packetLossPct || 0,
      },
      timestamp: now,
    }

  setCurrentMetrics(current)
  setMetricsHistory(prev => [...prev, current].slice(-MAX_POINTS))
  }, [pc, webrtcStats.history, confHistory])

  const getQualityColor = (quality: string) => {
    switch (quality) {
      case "excellent": return "bg-emerald-400"
      case "good": return "bg-green-500"
      case "fair": return "bg-yellow-500"
      case "poor": return "bg-red-400"
      default: return "bg-slate-400"
    }
  }

  const getPerformanceLevel = (value: number, thresholds: { good: number; warning: number }) => {
    if (value <= thresholds.good) return { level: "good", color: "text-emerald-400" }
    if (value <= thresholds.warning) return { level: "warning", color: "text-yellow-500" }
    return { level: "error", color: "text-red-400" }
  }

  const getTrendIcon = (current: number, previous: number) => {
    if (Math.abs(current - previous) < 0.1) return <Minus className="w-3 h-3 text-slate-400" />
    return current > previous ? 
      <TrendingUp className="w-3 h-3 text-emerald-400" /> : 
      <TrendingDown className="w-3 h-3 text-red-400" />
  }

  const exportMetrics = () => {
    const dataStr = JSON.stringify(metricsHistory, null, 2)
    const dataBlob = new Blob([dataStr], { type: 'application/json' })
    const url = URL.createObjectURL(dataBlob)
    const link = document.createElement('a')
    link.href = url
    link.download = `metrics-${new Date().toISOString().split('T')[0]}.json`
    link.click()
    URL.revokeObjectURL(url)
    onExportMetrics?.(metricsHistory)
  }

  const baseTs = metricsHistory.length ? metricsHistory[0].timestamp : Date.now()
  const chartData = metricsHistory.map((data) => ({
    time: Math.max(0, Math.round((data.timestamp - baseTs) / 1000)),
    median: data.latency.median,
    p95: data.latency.p95,
    fps: data.fps.current,
    uplink: data.bandwidth.uplink / 1000,
    downlink: data.bandwidth.downlink / 1000
  }))

  const confidenceHistogram = currentMetrics?.detection.confidence.reduce((acc, conf) => {
    const bucket = Math.floor(conf * 10) / 10
    acc[bucket] = (acc[bucket] || 0) + 1
    return acc
  }, {} as Record<number, number>) || {}

  const histogramData = Object.entries(confidenceHistogram).map(([conf, count]) => ({
    confidence: parseFloat(conf),
    count
  })).sort((a, b) => a.confidence - b.confidence)

  if (!currentMetrics) {
    return (
      <div className="bg-slate-950 p-6 rounded-lg">
        <div className="animate-pulse text-slate-400">Loading metrics...</div>
      </div>
    )
  }

  const latencyPerf = getPerformanceLevel(currentMetrics.latency.median, { good: 50, warning: 100 })
  const fpsPerf = getPerformanceLevel(30 - currentMetrics.fps.current, { good: 2, warning: 5 })
  const previous = metricsHistory[metricsHistory.length - 2]

  return (
    <div className="bg-slate-950 space-y-6">
      {/* Header with Export */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-display font-semibold text-slate-100">Real-time Metrics</h2>
          <p className="text-sm text-slate-400">Live performance monitoring for WebRTC video pipeline</p>
        </div>
        <Button 
          onClick={exportMetrics}
          variant="outline"
          size="sm"
          className="bg-slate-900 hover:bg-slate-800 border-slate-700"
        >
          <DownloadIcon className="w-4 h-4 mr-2" />
          Export Metrics
        </Button>
      </div>

      {/* Key Performance Indicators */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Zap className="w-4 h-4" />
              Latency (Median)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <div className={`text-2xl font-semibold ${latencyPerf.color}`}>
                  {currentMetrics.latency.median.toFixed(1)}ms
                </div>
                <div className="text-xs text-slate-500">
                  P95: {currentMetrics.latency.p95.toFixed(1)}ms
                </div>
              </div>
              {previous && getTrendIcon(currentMetrics.latency.median, previous.latency.median)}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Activity className="w-4 h-4" />
              Frame Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <div className={`text-2xl font-semibold ${fpsPerf.color}`}>
                  {currentMetrics.fps.current.toFixed(1)} FPS
                </div>
                <div className="text-xs text-slate-500">
                  Avg: {currentMetrics.fps.average.toFixed(1)} FPS
                </div>
              </div>
              {previous && getTrendIcon(currentMetrics.fps.current, previous.fps.current)}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Wifi className="w-4 h-4" />
              Bandwidth
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm">
                <Upload className="w-3 h-3 text-blue-400" />
                <span className="text-slate-300">{(currentMetrics.bandwidth.uplink / 1000).toFixed(1)} Mbps</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Download className="w-3 h-3 text-emerald-400" />
                <span className="text-slate-300">{(currentMetrics.bandwidth.downlink / 1000).toFixed(1)} Mbps</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Eye className="w-4 h-4" />
              Detection
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-2xl font-semibold text-slate-100">
                  {(currentMetrics.detection.avgConfidence * 100).toFixed(1)}%
                </div>
                <div className="text-xs text-slate-500">
                  Avg Confidence
                </div>
              </div>
              <Badge 
                variant="secondary" 
                className={`${getQualityColor(currentMetrics.connection.quality)} text-slate-950 font-medium`}
              >
                {currentMetrics.connection.quality}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Latency Chart */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-lg font-display font-semibold text-slate-100">
              End-to-End Latency
            </CardTitle>
            <p className="text-xs text-slate-400">Real-time latency monitoring over time</p>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis 
                    dataKey="time" 
                    stroke="#94a3b8" 
                    fontSize={12}
                    tickFormatter={(value) => `${value}s`}
                  />
                  <YAxis 
                    stroke="#94a3b8" 
                    fontSize={12}
                    tickFormatter={(value) => `${value}ms`}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1e293b', 
                      border: '1px solid #334155',
                      borderRadius: '6px',
                      color: '#f1f5f9'
                    }}
                    formatter={(value: number, name: string) => [
                      `${value.toFixed(1)}ms`,
                      name === 'median' ? 'Median' : 'P95'
                    ]}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="median" 
                    stroke="#2563eb" 
                    strokeWidth={2}
                    dot={false}
                    name="median"
                  />
                  <Line 
                    type="monotone" 
                    dataKey="p95" 
                    stroke="#f87171" 
                    strokeWidth={2}
                    dot={false}
                    name="p95"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* FPS Chart */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-lg font-display font-semibold text-slate-100">
              Frame Rate Performance
            </CardTitle>
            <p className="text-xs text-slate-400">Current and target FPS over time</p>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis 
                    dataKey="time" 
                    stroke="#94a3b8" 
                    fontSize={12}
                    tickFormatter={(value) => `${value}s`}
                  />
                  <YAxis 
                    stroke="#94a3b8" 
                    fontSize={12}
                    domain={[20, 35]}
                    tickFormatter={(value) => `${value} FPS`}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1e293b', 
                      border: '1px solid #334155',
                      borderRadius: '6px',
                      color: '#f1f5f9'
                    }}
                    formatter={(value: number) => [`${value.toFixed(1)} FPS`, 'Current FPS']}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="fps" 
                    stroke="#34d399" 
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Bandwidth Chart */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-lg font-display font-semibold text-slate-100">
              Bandwidth Usage
            </CardTitle>
            <p className="text-xs text-slate-400">Upload and download bandwidth over time</p>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis 
                    dataKey="time" 
                    stroke="#94a3b8" 
                    fontSize={12}
                    tickFormatter={(value) => `${value}s`}
                  />
                  <YAxis 
                    stroke="#94a3b8" 
                    fontSize={12}
                    tickFormatter={(value) => `${value} Mbps`}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1e293b', 
                      border: '1px solid #334155',
                      borderRadius: '6px',
                      color: '#f1f5f9'
                    }}
                    formatter={(value: number, name: string) => [
                      `${value.toFixed(1)} Mbps`,
                      name === 'uplink' ? 'Upload' : 'Download'
                    ]}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="uplink" 
                    stroke="#2563eb" 
                    strokeWidth={2}
                    dot={false}
                    name="uplink"
                  />
                  <Line 
                    type="monotone" 
                    dataKey="downlink" 
                    stroke="#34d399" 
                    strokeWidth={2}
                    dot={false}
                    name="downlink"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Detection Confidence Histogram */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-lg font-display font-semibold text-slate-100">
              Detection Confidence
            </CardTitle>
            <p className="text-xs text-slate-400">Distribution of detection confidence scores</p>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={histogramData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis 
                    dataKey="confidence" 
                    stroke="#94a3b8" 
                    fontSize={12}
                    tickFormatter={(value) => `${(value * 100).toFixed(0)}%`}
                  />
                  <YAxis 
                    stroke="#94a3b8" 
                    fontSize={12}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1e293b', 
                      border: '1px solid #334155',
                      borderRadius: '6px',
                      color: '#f1f5f9'
                    }}
                    formatter={(value: number) => [`${value} detections`, 'Count']}
                    labelFormatter={(value) => `Confidence: ${(value * 100).toFixed(0)}%`}
                  />
                  <Bar 
                    dataKey="count" 
                    fill="#a78bfa" 
                    radius={[2, 2, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Connection Quality & Frame Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-lg font-display font-semibold text-slate-100 flex items-center gap-2">
              <Gauge className="w-5 h-5" />
              Connection Quality
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-slate-400">Overall Quality</span>
                  <Badge 
                    variant="secondary" 
                    className={`${getQualityColor(currentMetrics.connection.quality)} text-slate-950 font-medium capitalize`}
                  >
                    {currentMetrics.connection.quality}
                  </Badge>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-slate-400">Round Trip Time</div>
                  <div className="text-slate-100 font-medium">{currentMetrics.connection.rtt.toFixed(1)}ms</div>
                </div>
                <div>
                  <div className="text-slate-400">Jitter</div>
                  <div className="text-slate-100 font-medium">{currentMetrics.connection.jitter.toFixed(2)}ms</div>
                </div>
                <div>
                  <div className="text-slate-400">Packet Loss</div>
                  <div className="text-slate-100 font-medium">{currentMetrics.connection.packetLoss.toFixed(2)}%</div>
                </div>
                <div>
                  <div className="text-slate-400">Server Latency</div>
                  <div className="text-slate-100 font-medium">{currentMetrics.latency.server.toFixed(1)}ms</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-lg font-display font-semibold text-slate-100 flex items-center gap-2">
              <Activity className="w-5 h-5" />
              Frame Processing
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-2xl font-semibold text-emerald-400">
                    {currentMetrics.fps.processed.toLocaleString()}
                  </div>
                  <div className="text-xs text-slate-400">Frames Processed</div>
                </div>
                <div>
                  <div className="text-2xl font-semibold text-red-400">
                    {currentMetrics.fps.dropped.toLocaleString()}
                  </div>
                  <div className="text-xs text-slate-400">Frames Dropped</div>
                </div>
              </div>
              
              <div className="pt-2 border-t border-slate-800">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Success Rate</span>
                  <span className="text-slate-100 font-medium">
                    {((currentMetrics.fps.processed / (currentMetrics.fps.processed + currentMetrics.fps.dropped)) * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="w-full bg-slate-800 rounded-full h-2 mt-2">
                  <div 
                    className="bg-emerald-400 h-2 rounded-full transition-all duration-300"
                    style={{ 
                      width: `${(currentMetrics.fps.processed / (currentMetrics.fps.processed + currentMetrics.fps.dropped)) * 100}%` 
                    }}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}