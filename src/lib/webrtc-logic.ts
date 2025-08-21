
// @/lib/webrtc-logic.ts

export const getCameraStream = async (): Promise<MediaStream> => {
    console.log("📷 Getting camera stream...");
    const stream = await navigator.mediaDevices.getUserMedia({
        video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            facingMode: 'environment',
        },
        audio: false,
    });
    console.log("✅ Camera stream obtained");
    return stream;
};

export const createWebRTCConnection = (
    onIceCandidate: (candidate: RTCIceCandidate) => void,
    onTrack: (event: RTCTrackEvent) => void
): RTCPeerConnection => {
    console.log("🔗 Creating WebRTC connection...");
    const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });

    pc.onicecandidate = (event) => {
        if (event.candidate) {
            onIceCandidate(event.candidate);
        }
    };

    pc.ontrack = onTrack;

    console.log("✅ WebRTC connection created");
    return pc;
};

export const addVideoTrack = (pc: RTCPeerConnection, stream: MediaStream) => {
    console.log("➕ Adding video track...");
    const videoTrack = stream.getVideoTracks()[0];
    pc.addTrack(videoTrack, stream);
    console.log("✅ Video track added");
};

export const createOffer = async (pc: RTCPeerConnection): Promise<RTCSessionDescriptionInit> => {
    console.log("📡 Creating offer...");
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    console.log("✅ Offer created");
    return offer;
};

export const sendOffer = async (sessionId: string, offer: RTCSessionDescriptionInit) => {
    console.log("📤 Sending offer to desktop...");
    await fetch(`/api/connection-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            sessionId,
            type: 'offer',
            payload: offer,
        }),
    });
    console.log("✅ Offer sent");
};

export const startStreaming = () => {
    console.log("🎬 Streaming started");
};

export const stopStreaming = (stream: MediaStream | null) => {
    if (stream) {
        console.log("🛑 Stopping stream tracks...");
        stream.getTracks().forEach(track => track.stop());
        console.log("✅ Stream tracks stopped");
    }
};
