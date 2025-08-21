"use client"

import { useState, useEffect, useCallback, useRef } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { 
  QrCode, 
  Copy, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Smartphone, 
  Wifi, 
  WifiOff,
  Globe,
  Home,
  RefreshCw,
  Settings,
  Signal,
  SignalHigh,
  SignalLow,
  SignalMedium
} from 'lucide-react'
import { motion } from 'framer-motion'
import type { ConnectionStatus, DeviceInfo, ConnectionQuality } from '@/lib/types'

interface ConnectionManagerProps {
  onConnectionStatusChange?: (status: ConnectionStatus) => void
  onDeviceConnected?: (deviceInfo: DeviceInfo) => void
  onConnectionQualityChange?: (quality: ConnectionQuality) => void
  ngrokUrl?: string
  enableNgrok?: boolean
  sessionId?: string
}

export default function ConnectionManager({
  onConnectionStatusChange,
  onDeviceConnected,
  onConnectionQualityChange,
  ngrokUrl = '',
  enableNgrok = false,
  sessionId = ''
}: ConnectionManagerProps) {
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected')
  const [connectionUrl, setConnectionUrl] = useState('')
  const [isLocalNetwork, setIsLocalNetwork] = useState(true)
  const [connectedDevice, setConnectedDevice] = useState<DeviceInfo | null>(null)
  const [connectionQuality, setConnectionQuality] = useState<ConnectionQuality>({
    latency: 0,
    bandwidth: 0,
    packetLoss: 0,
    signalStrength: 'good'
  })
  const [copySuccess, setCopySuccess] = useState(false)
  const qrCodeRef = useRef<HTMLDivElement>(null)
  const [QRCode, setQRCode] = useState<any>(null);

  useEffect(() => {
    import('qrcode.react').then((mod) => {
      setQRCode(() => mod.QRCodeSVG);
    });
  }, []);


  // Initialize connection URL
  useEffect(() => {
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const url = ngrokUrl || baseUrl;
    const fullUrl = sessionId ? `${url}/mobile/${sessionId}` : `${url}/mobile`;
    setConnectionUrl(fullUrl);
    
    // Log connection info for debugging
    if (ngrokUrl) {
      console.log('Ngrok URL available:', ngrokUrl);
      console.log('Mobile connection URL:', fullUrl);
      console.log('Session ID:', sessionId);
    } else {
      console.log('Using local URL:', fullUrl);
    }
  }, [ngrokUrl, sessionId])

  // Detect network type
  useEffect(() => {
    const hostname = typeof window !== 'undefined' ? window.location.hostname : 'localhost'
    setIsLocalNetwork(
      hostname === 'localhost' || 
      hostname === '127.0.0.1' || 
      hostname.startsWith('192.168.') ||
      hostname.startsWith('10.') ||
      hostname.startsWith('172.')
    )
  }, [])

  // Simulate connection status changes
  useEffect(() => {
    const interval = setInterval(() => {
      if (connectionStatus === 'connected') {
        const quality: ConnectionQuality = {
          latency: Math.floor(Math.random() * 100) + 20,
          bandwidth: Math.floor(Math.random() * 50) + 10,
          packetLoss: Math.random() * 5,
          signalStrength: ['excellent', 'good', 'fair', 'poor'][Math.floor(Math.random() * 4)] as ConnectionQuality['signalStrength']
        }
        setConnectionQuality(quality)
        onConnectionQualityChange?.(quality)
      }
    }, 2000)

    return () => clearInterval(interval)
  }, [connectionStatus, onConnectionQualityChange])

  // Handle status changes
  useEffect(() => {
    onConnectionStatusChange?.(connectionStatus)
  }, [connectionStatus, onConnectionStatusChange])

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(connectionUrl)
      setCopySuccess(true)
      setTimeout(() => setCopySuccess(false), 2000)
    } catch (err) {
      console.error('Failed to copy: ', err)
    }
  }

  const handleConnect = () => {
    setConnectionStatus('connecting')
    setTimeout(() => {
      const deviceInfo: DeviceInfo = {
        id: 'mobile-' + Date.now(),
        name: 'iPhone 15 Pro',
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
        screenSize: { width: 393, height: 852 },
        connectionTime: new Date(),
        ipAddress: '192.168.1.101'
      }
      setConnectedDevice(deviceInfo)
      setConnectionStatus('connected')
      onDeviceConnected?.(deviceInfo)
    }, 2000)
  }

  const handleDisconnect = () => {
    setConnectionStatus('disconnected')
    setConnectedDevice(null)
  }

  const handleReconnect = () => {
    setConnectionStatus('connecting')
    setTimeout(() => {
      setConnectionStatus('connected')
    }, 1500)
  }

  const getStatusIcon = () => {
    switch (connectionStatus) {
      case 'disconnected':
        return <QrCode className="h-5 w-5 text-slate-400" />
      case 'connecting':
        return <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />
      case 'connected':
        return <CheckCircle2 className="h-5 w-5 text-emerald-400" />
      case 'error':
        return <AlertCircle className="h-5 w-5 text-red-400" />
      default:
        return <QrCode className="h-5 w-5 text-slate-400" />
    }
  }

  const getStatusColor = () => {
    switch (connectionStatus) {
      case 'disconnected':
        return 'text-slate-400'
      case 'connecting':
        return 'text-blue-600'
      case 'connected':
        return 'text-emerald-400'
      case 'error':
        return 'text-red-400'
      default:
        return 'text-slate-400'
    }
  }

  const getQualityIcon = (quality: ConnectionQuality['signalStrength']) => {
    switch (quality) {
      case 'excellent':
        return <Signal className="h-4 w-4 text-emerald-400" />
      case 'good':
        return <SignalHigh className="h-4 w-4 text-emerald-400" />
      case 'fair':
        return <SignalMedium className="h-4 w-4 text-yellow-400" />
      case 'poor':
        return <SignalLow className="h-4 w-4 text-red-400" />
      default:
        return <Signal className="h-4 w-4 text-slate-400" />
    }
  }

  return (
    <div className="bg-slate-950">
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {getStatusIcon()}
              <div>
                <CardTitle className="text-slate-100 font-display">
                  Device Connection
                </CardTitle>
                <CardDescription className="text-slate-400">
                  {connectionStatus === 'disconnected' && 'Waiting for mobile device'}
                  {connectionStatus === 'connecting' && 'Connecting to device...'}
                  {connectionStatus === 'connected' && 'Device connected successfully'}
                  {connectionStatus === 'error' && 'Connection failed'}
                </CardDescription>
              </div>
            </div>
            <Badge 
              variant={connectionStatus === 'connected' ? 'default' : 'secondary'}
              className={`${getStatusColor()} bg-opacity-10 border-current`}
            >
              {connectionStatus.charAt(0).toUpperCase() + connectionStatus.slice(1)}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Network Mode Indicator */}
          <div className="flex items-center gap-2 text-sm">
            {isLocalNetwork ? (
              <>
                <Home className="h-4 w-4 text-slate-400" />
                <span className="text-slate-400">Local Network</span>
              </>
            ) : (
              <>
                <Globe className="h-4 w-4 text-blue-600" />
                <span className="text-blue-600">Public Network</span>
                {ngrokUrl && <Badge variant="outline">ngrok</Badge>}
              </>
            )}
          </div>

          {/* QR Code Section */}
          {connectionStatus !== 'connected' && (
            <motion.div 
              className="flex flex-col items-center space-y-4"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <div className="p-4 bg-slate-100 rounded-lg" ref={qrCodeRef}>
                {QRCode && connectionUrl && (
                  <QRCode
                    value={connectionUrl}
                    size={200}
                    bgColor={"#f1f5f9"}
                    fgColor={"#020617"}
                    level={"L"}
                    includeMargin={false}
                  />
                )}
              </div>
              <p className="text-center text-sm text-slate-400 max-w-xs">
                Scan the QR code with your mobile device camera to connect instantly
              </p>
            </motion.div>
          )}

          {/* URL Section */}
          <div className="space-y-3">
            <Label htmlFor="connection-url" className="text-slate-100 font-medium">
              Mobile Connection URL
            </Label>
            <div className="flex gap-2">
              <Input
                id="connection-url"
                value={connectionUrl}
                readOnly
                className="bg-slate-800 border-slate-700 text-slate-100 font-mono text-sm"
              />
              <Button
                onClick={copyToClipboard}
                variant="outline"
                size="icon"
                className="border-slate-700 hover:bg-slate-800"
              >
                {copySuccess ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
            {copySuccess && (
              <motion.p 
                className="text-emerald-400 text-sm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                URL copied to clipboard!
              </motion.p>
            )}
            {sessionId && (
              <div className="text-xs text-slate-400 text-center">
                Session ID: <span className="font-mono">{sessionId}</span>
              </div>
            )}
          </div>

          {/* ngrok URL Section */}
          {enableNgrok && !ngrokUrl && (
             <div className="space-y-3">
                <Label className="text-slate-100 font-medium">
                    ngrok Status
                </Label>
                <div className="flex items-center gap-2 p-3 bg-slate-800 rounded-md">
                    <Loader2 className="h-4 w-4 text-slate-400 animate-spin" />
                    <span className="text-sm text-slate-400">Initializing ngrok tunnel...</span>
                </div>
                <p className="text-xs text-slate-500">
                    Please wait while we establish a public URL.
                </p>
            </div>
          )}

          <Separator className="bg-slate-800" />

          {/* Connected Device Info */}
          {connectionStatus === 'connected' && connectedDevice && (
            <motion.div 
              className="space-y-4"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <div className="flex items-center gap-3">
                <Smartphone className="h-5 w-5 text-emerald-400" />
                <h3 className="font-medium text-slate-100">Connected Device</h3>
              </div>
              
              <div className="bg-slate-800 rounded-lg p-4 space-y-3">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-slate-400">Device:</span>
                    <p className="text-slate-100 font-medium">{connectedDevice.name}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Screen:</span>
                    <p className="text-slate-100">
                      {connectedDevice.screenSize.width} × {connectedDevice.screenSize.height}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400">IP Address:</span>
                    <p className="text-slate-100 font-mono">{connectedDevice.ipAddress}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Connected:</span>
                    <p className="text-slate-100">
                      {connectedDevice.connectionTime.toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              </div>

              {/* Connection Quality */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  {getQualityIcon(connectionQuality.signalStrength)}
                  <h4 className="font-medium text-slate-100">Connection Quality</h4>
                </div>
                
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div className="text-center">
                    <p className="text-slate-400">Latency</p>
                    <p className="text-slate-100 font-medium">{connectionQuality.latency}ms</p>
                  </div>
                  <div className="text-center">
                    <p className="text-slate-400">Bandwidth</p>
                    <p className="text-slate-100 font-medium">{connectionQuality.bandwidth} Mbps</p>
                  </div>
                  <div className="text-center">
                    <p className="text-slate-400">Packet Loss</p>
                    <p className="text-slate-100 font-medium">{connectionQuality.packetLoss.toFixed(1)}%</p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* Connection Controls */}
          <div className="flex gap-2">
            {connectionStatus === 'disconnected' && (
              <Button onClick={handleConnect} className="bg-blue-600 hover:bg-blue-700">
                <Wifi className="h-4 w-4 mr-2" />
                Simulate Connection
              </Button>
            )}
            
            {connectionStatus === 'connected' && (
              <>
                <Button 
                  onClick={handleReconnect} 
                  variant="outline"
                  className="border-slate-700 hover:bg-slate-800"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Reconnect
                </Button>
                <Button 
                  onClick={handleDisconnect} 
                  variant="outline"
                  className="border-slate-700 hover:bg-slate-800"
                >
                  <WifiOff className="h-4 w-4 mr-2" />
                  Disconnect
                </Button>
              </>
            )}
            
            {connectionStatus === 'error' && (
              <Button onClick={handleConnect} variant="outline">
                <RefreshCw className="h-4 w-4 mr-2" />
                Retry Connection
              </Button>
            )}
          </div>

          {/* Troubleshooting Tips */}
          {connectionStatus === 'error' && (
            <motion.div 
              className="bg-red-400/10 border border-red-400/20 rounded-lg p-4"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="flex items-start gap-3">
                <Settings className="h-5 w-5 text-red-400 mt-0.5" />
                <div className="space-y-2">
                  <h4 className="font-medium text-red-400">Troubleshooting Tips</h4>
                  <ul className="text-sm text-slate-300 space-y-1">
                    <li>• Ensure both devices are on the same network</li>
                    <li>• Check firewall settings and allow the application</li>
                    <li>• Try refreshing the page and scanning the QR code again</li>
                    <li>• For public access, ensure your ngrok URL is correct</li>
                  </ul>
                </div>
              </div>
            </motion.div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}