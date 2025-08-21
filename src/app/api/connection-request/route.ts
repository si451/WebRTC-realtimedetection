import { NextResponse } from 'next/server';

// Store connection data per session
const connections = new Map<string, {
  offer?: RTCSessionDescriptionInit;
  answer?: RTCSessionDescriptionInit;
  mobileCandidates: RTCIceCandidateInit[];
  desktopCandidates: RTCIceCandidateInit[];
  timestamp: number;
}>();

function getSession(sessionId: string) {
    if (!connections.has(sessionId)) {
        connections.set(sessionId, {
            mobileCandidates: [],
            desktopCandidates: [],
            timestamp: Date.now(),
        });
    }
    return connections.get(sessionId)!;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { sessionId, type, payload, sender } = body;

    if (!sessionId || !type || !payload) {
        return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    const session = getSession(sessionId);
    session.timestamp = Date.now();

    switch (type) {
        case 'offer':
            console.log(`[API] Received offer for ${sessionId}`);
            session.offer = payload;
            break;
        case 'answer':
            console.log(`[API] Received answer for ${sessionId}`);
            session.answer = payload;
            break;
        case 'ice-candidate':
            console.log(`[API] Received ICE candidate for ${sessionId} from ${sender}`);
            if (sender === 'mobile') {
                session.mobileCandidates.push(payload);
            } else if (sender === 'desktop') {
                session.desktopCandidates.push(payload);
            } else {
                 return NextResponse.json({ error: 'Missing sender for ice-candidate' }, { status: 400 });
            }
            break;
        default:
            return NextResponse.json({ error: 'Invalid type' }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[API] POST Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const sessionId = searchParams.get('sessionId');
        const role = searchParams.get('role'); // 'mobile' or 'desktop'

        if (!sessionId || !role) {
            return NextResponse.json({ error: 'sessionId and role are required' }, { status: 400 });
        }

        const session = connections.get(sessionId);

        if (!session) {
            // Return empty object if session not started, so client doesn't error
            return NextResponse.json({});
        }

        let data: any = {};
        if (role === 'desktop') {
            // Desktop polls for offer and mobile ICE candidates
            if (session.offer) {
                data.offer = session.offer;
                session.offer = undefined; // Consume it
            }
            if (session.mobileCandidates.length > 0) {
                data.candidates = session.mobileCandidates;
                session.mobileCandidates = []; // Consume them
            }
        } else if (role === 'mobile') {
            // Mobile polls for answer and desktop ICE candidates
            if (session.answer) {
                data.answer = session.answer;
                session.answer = undefined; // Consume it
            }
            if (session.desktopCandidates.length > 0) {
                data.candidates = session.desktopCandidates;
                session.desktopCandidates = []; // Consume them
            }
        }
        
        return NextResponse.json(data);

    } catch (error) {
        console.error('[API] GET Error:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

// Clean up old connections every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [sessionId, connection] of connections.entries()) {
    if (now - connection.timestamp > 5 * 60 * 1000) { // 5 minutes
      console.log(`[API] Cleaning up old connection: ${sessionId}`);
      connections.delete(sessionId);
    }
  }
}, 5 * 60 * 1000);
