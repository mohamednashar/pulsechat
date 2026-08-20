import { create } from 'zustand';
import { getSocket } from '../socket';
import { useAuthStore } from './authStore';
import { startRingtone, stopRingtone } from '../ringtone';

const ICE_CONFIG = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

let bound = false;
let answering = false;
let pc = null;
let localStream = null;
let remoteStream = null;
let ringTimer = null;
let ringStop = null;
let pendingCandidates = [];

function makeId() {
  return `call_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function flushCandidates() {
  if (!pc || pendingCandidates.length === 0) return;
  const queue = pendingCandidates;
  pendingCandidates = [];
  queue.forEach((candidate) => {
    try {
      pc.addIceCandidate(candidate);
    } catch {}
  });
}

function resetAll() {
  clearTimeout(ringTimer);
  ringTimer = null;
  if (ringStop) {
    ringStop();
    ringStop = null;
  }
  answering = false;
  pendingCandidates = [];
  if (localStream) localStream.getTracks().forEach((t) => t.stop());
  if (remoteStream) remoteStream.getTracks().forEach((t) => t.stop());
  localStream = null;
  remoteStream = null;
  if (pc) {
    pc.ontrack = null;
    pc.onicecandidate = null;
    pc.onconnectionstatechange = null;
    try {
      pc.close();
    } catch {}
    pc = null;
  }
}

function toastError(message) {
  import('../../components/ui/Toast').then(({ toast }) => toast.error(message));
}

function toastInfo(message) {
  import('../../components/ui/Toast').then(({ toast }) => toast.info(message));
}

export const useCallStore = create((set, get) => ({
  call: null,
  muted: false,
  videoOff: false,

  init: () => {
    if (bound) return;
    bound = true;
    const socket = getSocket();

    const clear = () => {
      resetAll();
      set({ call: null, muted: false, videoOff: false });
    };

    socket.on('call:incoming', ({ callId, conversationId, callType, from, offer }) => {
      if (get().call) {
        socket.emit('call:reject', { callId });
        return;
      }
      ringStop = startRingtone('incoming');
      set({ call: { id: callId, status: 'incoming', callType, direction: 'incoming', peer: from, conversationId, offer } });
    });

    socket.on('call:accepted', ({ callId, answer }) => {
      const c = get().call;
      if (!c || c.id !== callId) return;
      clearTimeout(ringTimer);
      ringTimer = null;
      if (ringStop) {
        ringStop();
        ringStop = null;
      }
      if (pc && answer && pc.signalingState === 'have-local-offer') {
        pc.setRemoteDescription(answer)
          .then(() => {
            flushCandidates();
            set({ call: { ...get().call, status: 'active', startTime: Date.now() } });
          })
          .catch(() => {
            get().endCall();
          });
      } else {
        set({ call: { ...c, status: 'active', startTime: Date.now() } });
      }
    });

    socket.on('call:rejected', ({ callId, reason }) => {
      const c = get().call;
      if (!c || c.id !== callId) return;
      const wasOutgoing = c.direction === 'outgoing';
      clear();
      if (wasOutgoing) toastInfo(reason === 'offline' ? 'User is offline' : 'Call declined');
    });

    socket.on('call:busy', ({ callId }) => {
      const c = get().call;
      if (!c || c.id !== callId) return;
      clear();
      toastInfo('User is on another call');
    });

    socket.on('call:cancelled', ({ callId }) => {
      const c = get().call;
      if (!c || c.id !== callId) return;
      clear();
      toastInfo('Call cancelled');
    });

    socket.on('call:ended', ({ callId }) => {
      const c = get().call;
      if (!c || c.id !== callId) return;
      clear();
    });

    socket.on('call:signal', ({ callId, signal }) => {
      const c = get().call;
      if (!c || c.id !== callId || !pc || !signal?.candidate) return;
      if (pc.remoteDescription) {
        try {
          pc.addIceCandidate(signal.candidate);
        } catch {}
      } else {
        pendingCandidates.push(signal.candidate);
      }
    });
  },

  startCall: async (conversationId, peer, callType) => {
    const socket = getSocket();
    const me = useAuthStore.getState().user;
    if (!me) return;
    resetAll();
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: callType === 'video' });
    } catch (err) {
      resetAll();
      toastError(err?.name === 'NotAllowedError' ? 'Microphone access was denied' : 'Could not start the call');
      return;
    }

    pc = new RTCPeerConnection(ICE_CONFIG);
    localStream.getTracks().forEach((t) => pc.addTrack(t, localStream));
    pc.onicecandidate = (e) => {
      if (!e.candidate) return;
      const id = get().call?.id;
      if (id) socket.emit('call:signal', { callId: id, targetUserId: peer.id, signal: { candidate: e.candidate } });
    };
    pc.ontrack = (e) => {
      const stream = e.streams[0];
      if (stream) {
        remoteStream = stream;
        set({ call: { ...get().call, remoteStream: stream } });
      }
    };
    pc.onconnectionstatechange = () => {
      if (pc && ['failed', 'closed', 'disconnected'].includes(pc.connectionState)) get().endCall();
    };

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const callId = makeId();
      set({ call: { id: callId, status: 'ringing', callType, direction: 'outgoing', peer, conversationId, localStream, startTime: null } });
      socket.emit('call:invite', { callId, conversationId, targetUserId: peer.id, callType, offer: pc.localDescription });
      ringStop = startRingtone('outgoing');
      ringTimer = setTimeout(() => {
        const c = get().call;
        if (c && c.id === callId && c.status === 'ringing') get().endCall();
      }, 30000);
    } catch {
      resetAll();
      set({ call: null });
      toastError('Could not start the call');
    }
  },

  acceptCall: async () => {
    const c = get().call;
    if (!c || answering) return;
    if (c.status !== 'incoming') return;
    answering = true;
    const socket = getSocket();
    resetAll();
    answering = true;
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: c.callType === 'video' });
    } catch (err) {
      resetAll();
      set({ call: null });
      toastError('Could not answer the call');
      return;
    }

    pc = new RTCPeerConnection(ICE_CONFIG);
    localStream.getTracks().forEach((t) => pc.addTrack(t, localStream));
    pc.onicecandidate = (e) => {
      if (!e.candidate) return;
      socket.emit('call:signal', { callId: c.id, targetUserId: c.peer.id, signal: { candidate: e.candidate } });
    };
    pc.ontrack = (e) => {
      const stream = e.streams[0];
      if (stream) {
        remoteStream = stream;
        set({ call: { ...get().call, remoteStream: stream } });
      }
    };
    pc.onconnectionstatechange = () => {
      if (pc && ['failed', 'closed', 'disconnected'].includes(pc.connectionState)) get().endCall();
    };

    try {
      if (c.offer && pc.signalingState === 'stable') {
        await pc.setRemoteDescription(c.offer);
      }
      flushCandidates();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('call:accept', { callId: c.id, answer: pc.localDescription });
      set({ call: { ...c, status: 'active', startTime: Date.now(), localStream, remoteStream } });
    } catch {
      resetAll();
      set({ call: null });
      toastError('Could not answer the call');
    } finally {
      answering = false;
    }
  },

  rejectCall: () => {
    const c = get().call;
    if (!c) return;
    if (c.direction === 'incoming' && c.status === 'incoming') {
      getSocket().emit('call:reject', { callId: c.id });
    }
    resetAll();
    set({ call: null, muted: false, videoOff: false });
  },

  endCall: () => {
    const c = get().call;
    if (!c) return;
    const socket = getSocket();
    if (c.direction === 'outgoing' && c.status === 'ringing') {
      socket.emit('call:cancel', { callId: c.id });
    } else if (c.status === 'incoming') {
      socket.emit('call:reject', { callId: c.id });
    } else if (c.status === 'active') {
      socket.emit('call:end', { callId: c.id });
    }
    resetAll();
    set({ call: null, muted: false, videoOff: false });
  },

  toggleMute: () => {
    set((s) => {
      if (!localStream) return s;
      const next = !s.muted;
      localStream.getAudioTracks().forEach((t) => (t.enabled = !next));
      return { muted: next };
    });
  },

  toggleVideo: () => {
    set((s) => {
      if (!localStream) return s;
      const next = !s.videoOff;
      localStream.getVideoTracks().forEach((t) => (t.enabled = !next));
      return { videoOff: next };
    });
  },
}));
