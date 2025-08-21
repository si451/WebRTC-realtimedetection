import { NextResponse } from 'next/server'

export async function GET() {
  try {
    // Get ngrok URL from environment variable or server
    const ngrokUrl = process.env.NGROK_URL || 'https://localhost:3000'
    
    return NextResponse.json({ 
      url: ngrokUrl,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Error getting ngrok URL:', error)
    return NextResponse.json(
      { error: 'Failed to get ngrok URL' },
      { status: 500 }
    )
  }
}
