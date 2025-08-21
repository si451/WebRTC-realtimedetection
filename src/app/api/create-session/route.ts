import { NextResponse } from 'next/server'

export async function POST() {
  try {
    // Generate a unique session ID
    const sessionId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
    
    return NextResponse.json({
      sessionId,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Error creating session:', error)
    return NextResponse.json(
      { error: 'Failed to create session' },
      { status: 500 }
    )
  }
}
