import { roomCode } from './invite-links.js';
import Peer, { type DataConnection, type MediaConnection } from 'peerjs';

export type MessageType =
  | 'text'
  | 'voice'
  | 'typing_start'
  | 'typing_stop'
  | 'reaction'
  | 'read'
  | 'public_text'
  | 'ad'
  | 'gif'
  | 'image'
  | 'call_end'
  | 'camera_status'
  | 'decline'
  | 'accept'
  | 'call_invite'
  | 'call_cancel'
  | 'call_decline'
  | 'call_accept'
  | 'chat_leave'
  | 'user_info';

export type IncomingMessage = {
  id: string;
  senderId: string;
  senderName: string;
  type: MessageType;
  text?: string;
  voiceBlob?: string; // base64 encoded audio
  adImageUrl?: string; // image for ads
  gifUrl?: string; // animated gif URL
  imageUrl?: string; // photo/image attachment URL
  thumbUrl?: string; // permanent embedded thumbnail URL
  reaction?: string;
  targetId?: string; // for reactions/read receipts
  replyToId?: string; // ID of the message being replied to
  replyText?: string; // Text snippet of the replied message
  timestamp: number;
  status?: 'sent' | 'delivered' | 'read';
  isPrivate?: boolean;
  recipientId?: string;
};

export const PEER_CONFIG = {
  ...(['localhost', '127.0.0.1'].includes(location.hostname) && /^https?:$/.test(location.protocol) && location.port ? {
    host: location.hostname,
    port: Number(location.port),
    secure: location.protocol === 'https:',
    path: '/signal',
  } : {}),
  debug: 1,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun3.l.google.com:19302' },
      { urls: 'stun:stun4.l.google.com:19302' },
      { urls: 'stun:global.stun.twilio.com:3478' },
      { urls: 'stun:stun.cloudflare.com:3478' }
    ]
  }
};

const STABLE_PEER_ID_KEY = 'malluchat_stable_peer_id';

function readStoredPeerId(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(STABLE_PEER_ID_KEY) || '';
    }
  } catch {
    // Ignore storage access failures in restricted contexts
  }
  return '';
}

function savePeerId(id: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STABLE_PEER_ID_KEY, id);
    }
  } catch {
    // Ignore storage access failures in restricted contexts
  }
}

function generateFreshPeerId(): string {
  return Math.floor(Math.random() * 36 ** 6).toString(36).padStart(6, '0').toUpperCase();
}

export class PeerEngine {
  public peer: Peer | null = null;
  public connection: DataConnection | null = null;
  public callConnection: MediaConnection | null = null;
  public localStream: MediaStream | null = null;

  public onMessage?: (msg: IncomingMessage) => void;
  public onSignalingLost?: () => void;
  public onConnected?: () => void;
  public onDisconnected?: () => void;
  public onCallReceived?: (call: MediaConnection) => void;
  public onCallEnded?: () => void;
  public onConnectionRequest?: (conn: DataConnection, metadata: Record<string, unknown> | undefined) => void;

  public id: string = '';
  public heartbeatInterval: ReturnType<typeof setInterval> | null = null;

  private connectionTimeout: ReturnType<typeof setTimeout> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private iceDisconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private iceFailureTimer: ReturnType<typeof setTimeout> | null = null;
  private iceCleanup: (() => void) | null = null;
  private signalingReconnectAttempts = 0;
  private savedOnReady: ((id: string) => void) | null = null;
  private savedOnError: ((err: unknown) => void) | null = null;
  private savedOnIdAssigned: ((id: string) => void) | undefined = undefined;
  private isDestroyed = false;
  private pendingConnect?: { remoteId: string; metadata?: Record<string, unknown> };

  private clearInitTimeout() {
    if (this.connectionTimeout) {
      clearTimeout(this.connectionTimeout);
      this.connectionTimeout = null;
    }
  }

  private clearSignalingReconnectTimer() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private clearConnectionTimers() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    if (this.iceDisconnectTimer) {
      clearTimeout(this.iceDisconnectTimer);
      this.iceDisconnectTimer = null;
    }
    if (this.iceFailureTimer) {
      clearTimeout(this.iceFailureTimer);
      this.iceFailureTimer = null;
    }
    if (this.iceCleanup) {
      this.iceCleanup();
      this.iceCleanup = null;
    }
  }

  private scheduleSignalingReconnect() {
    if (this.isDestroyed || this.reconnectTimer) return;
    this.onSignalingLost?.();

    const delay = Math.min(1000 * Math.pow(2, this.signalingReconnectAttempts), 15000);
    this.signalingReconnectAttempts = Math.min(this.signalingReconnectAttempts + 1, 5);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.isDestroyed) return;
      if (!this.peer || this.peer.destroyed) {
        this.ensureSignalingConnected();
      } else if (this.peer.disconnected) {
        try {
          this.peer.reconnect();
        } catch (err) {
          console.warn('PeerJS signaling reconnect error:', err);
          this.scheduleSignalingReconnect();
        }
      }
    }, delay);
  }

  initialize(
    onReady: (id: string) => void,
    onError: (err: unknown) => void,
    onIdAssigned?: (id: string) => void
  ) {
    this.isDestroyed = false;
    this.savedOnReady = onReady;
    this.savedOnError = onError;
    this.savedOnIdAssigned = onIdAssigned;

    this.clearInitTimeout();
    this.clearSignalingReconnectTimer();

    let id = this.id || roomCode(readStoredPeerId());
    if (!id) {
      id = generateFreshPeerId();
      savePeerId(id);
    }
    this.id = id;
    onIdAssigned?.(id);

    const peer = new Peer(id, PEER_CONFIG);
    this.peer = peer;

    // Retry transient failures with the same ID so existing room codes remain valid.
    this.connectionTimeout = setTimeout(() => {
      if (this.peer === peer && !peer.open && !peer.destroyed && !this.connection?.open) {
        this.peer = null;
        peer.destroy();
        this.scheduleSignalingReconnect();
      }
    }, 10000);

    peer.on('open', (connectedId) => {
      if (this.peer !== peer || this.isDestroyed) return;
      this.clearInitTimeout();
      this.clearSignalingReconnectTimer();
      this.signalingReconnectAttempts = 0;
      this.id = connectedId;
      onReady(connectedId);
      const pending = this.pendingConnect;
      if (pending) this.connectToPeer(pending.remoteId, pending.metadata);
    });

    peer.on('connection', (conn) => {
      if (this.onConnectionRequest) {
        const meta = (conn.metadata || (conn as unknown as { options?: { metadata?: Record<string, unknown> } }).options?.metadata) as
          | Record<string, unknown>
          | undefined;
        this.onConnectionRequest(conn, meta);
      } else if (!this.connection) {
        this.setupConnection(conn);
      } else {
        conn.close();
      }
    });

    peer.on('call', (call) => {
      if (this.onCallReceived) {
        this.onCallReceived(call);
      }
    });

    peer.on('error', (err: unknown) => {
      if (this.peer !== peer || this.isDestroyed) return;
      const peerErr = err as { type?: string } | undefined;
      if (peerErr?.type === 'unavailable-id') {
        console.warn(`Peer ID ${id} is unavailable. Generating a new one...`);
        // Another tab can already own the saved ID. Keep its saved identity.
        this.id = generateFreshPeerId();
        peer.destroy();
        if (this.peer === peer) {
          this.peer = null;
          this.initialize(onReady, onError, onIdAssigned);
        }
        return;
      }

      if (
        peerErr?.type &&
        ['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected'].includes(peerErr.type)
      ) {
        this.scheduleSignalingReconnect();
      }

      onError(err);
    });

    peer.on('disconnected', () => {
      if (this.isDestroyed || this.peer !== peer) return;
      console.log('PeerJS disconnected from signaling. Scheduling reconnect...');
      this.scheduleSignalingReconnect();
    });
  }

  ensureSignalingConnected(): void {
    if (this.isDestroyed) return;
    if (!this.peer || this.peer.destroyed) {
      if (this.savedOnReady && this.savedOnError) {
        this.initialize(this.savedOnReady, this.savedOnError, this.savedOnIdAssigned);
      }
      return;
    }
    if (this.peer.disconnected) {
      this.clearSignalingReconnectTimer();
      try {
        this.peer.reconnect();
      } catch (err) {
        console.warn('PeerJS immediate signaling reconnect failed:', err);
        this.scheduleSignalingReconnect();
      }
    }
  }

  connectToPeer(remoteId: string, metadata?: Record<string, unknown>) {
    if (!remoteId) return;
    if (!this.peer?.open || this.peer.disconnected || this.peer.destroyed) {
      this.pendingConnect = { remoteId, metadata };
      this.ensureSignalingConnected();
      return;
    }
    this.pendingConnect = undefined;
    const conn = this.peer.connect(remoteId, {
      metadata: { ...metadata, peerId: this.id },
      reliable: true,
    });
    if (conn) this.setupConnection(conn);
  }

  sendDeclineRequest(remoteId: string, metadata?: Record<string, unknown>) {
    if (!this.peer || this.peer.destroyed || !remoteId) return;
    try {
      const conn = this.peer.connect(remoteId, { metadata });
      conn.on('open', () => {
        setTimeout(() => {
          try {
            conn.close();
          } catch {
            // Ignore close failures
          }
        }, 1000);
      });
      conn.on('error', () => {});
    } catch (e) {
      console.warn('sendDeclineRequest error:', e);
    }
  }

  setupConnection(conn: DataConnection) {
    this.pendingConnect = undefined;
    const prevConn = this.connection;
    // Update active reference BEFORE closing prevConn so prevConn's close listener ignores it
    this.connection = conn;
    this.clearConnectionTimers();

    if (prevConn && prevConn !== conn) {
      try {
        prevConn.close();
      } catch {
        // Ignore close failures on replaced connection
      }
    }

    let lastActivityAt = Date.now();

    const dropDeadConnection = (reason: string) => {
      if (this.connection !== conn) return;
      console.warn(`PeerJS DataConnection ${reason}; triggering recovery.`);
      this.clearConnectionTimers();
      this.connection = null;
      try {
        conn.close();
      } catch {
        // Ignore close failures
      }
      this.onDisconnected?.();
    };

    const attachIceListeners = () => {
      const pc = conn.peerConnection;
      if (!pc || this.iceCleanup) return;

      const handleIceChange = () => {
        if (this.connection !== conn) return;
        const state = pc.iceConnectionState;

        if (state === 'connected' || state === 'completed') {
          if (this.iceDisconnectTimer) {
            clearTimeout(this.iceDisconnectTimer);
            this.iceDisconnectTimer = null;
          }
          if (this.iceFailureTimer) {
            clearTimeout(this.iceFailureTimer);
            this.iceFailureTimer = null;
          }
          lastActivityAt = Date.now();
          return;
        }

        if (state === 'disconnected') {
          if (!this.iceDisconnectTimer) {
            this.iceDisconnectTimer = setTimeout(() => {
              this.iceDisconnectTimer = null;
              if (this.connection !== conn) return;
              if (pc.iceConnectionState === 'disconnected') {
                try {
                  pc.restartIce?.();
                } catch {
                  // Ignore if restartIce is unavailable
                }
                this.iceFailureTimer = setTimeout(() => {
                  this.iceFailureTimer = null;
                  if (
                    this.connection === conn &&
                    (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed')
                  ) {
                    dropDeadConnection('ICE disconnected timeout');
                  }
                }, 4000);
              }
            }, 5000);
          }
          return;
        }

        if (state === 'failed' || state === 'closed') {
          dropDeadConnection(`ICE state ${state}`);
        }
      };

      pc.addEventListener('iceconnectionstatechange', handleIceChange);
      this.iceCleanup = () => {
        pc.removeEventListener('iceconnectionstatechange', handleIceChange);
      };
    };

    const startHeartbeat = () => {
      this.clearConnectionTimers();
      lastActivityAt = Date.now();
      attachIceListeners();

      this.heartbeatInterval = setInterval(() => {
        if (this.connection !== conn) {
          this.clearConnectionTimers();
          return;
        }

        const pc = conn.peerConnection;
        if (
          pc &&
          (pc.iceConnectionState === 'failed' ||
            pc.connectionState === 'failed' ||
            pc.connectionState === 'closed')
        ) {
          dropDeadConnection('WebRTC peerConnection failed/closed');
          return;
        }

        if (conn.open && Date.now() - lastActivityAt > 28000) {
          dropDeadConnection('heartbeat timeout (28s without pong)');
          return;
        }

        if (conn.open) {
          try {
            conn.send({ type: 'ping', timestamp: Date.now() });
          } catch {
            // Send failure handled by close/error or next heartbeat timeout
          }
        }
      }, 8000);
    };

    const handleOpen = () => {
      if (this.connection !== conn) return;
      startHeartbeat();
      this.onConnected?.();
    };

    if (conn.open) {
      handleOpen();
    } else {
      conn.on('open', handleOpen);
      attachIceListeners();
    }

    conn.on('data', (data: unknown) => {
      if (this.connection !== conn) return;
      lastActivityAt = Date.now();

      const msg = data as { type?: string } | null;
      if (msg?.type === 'ping') {
        if (conn.open) {
          try {
            conn.send({ type: 'pong', timestamp: Date.now() });
          } catch {
            // Ignore
          }
        }
        return;
      }
      if (msg?.type === 'pong') {
        return;
      }
      this.onMessage?.(data as IncomingMessage);
    });

    conn.on('close', () => {
      if (this.connection !== conn) return;
      this.clearConnectionTimers();
      this.connection = null;
      this.onDisconnected?.();
    });

    conn.on('error', (err) => {
      console.warn('Peer connection error:', err);
      if (this.connection !== conn) return;
      this.clearConnectionTimers();
      this.connection = null;
      this.onDisconnected?.();
    });
  }

  isPeerConnected(expectedPeerId?: string): boolean {
    if (!this.connection?.open || this.connection.dataChannel?.readyState !== 'open') return false;
    if (expectedPeerId && this.connection.peer !== expectedPeerId) return false;
    return true;
  }

  sendMessage(msg: IncomingMessage, expectedPeerId?: string): boolean {
    if (!this.isPeerConnected(expectedPeerId)) return false;
    const channel = this.connection!;
    try {
      Promise.resolve(channel.send(msg)).catch(() => {
        if (this.connection === channel) channel.close();
      });
      return true;
    } catch (e) {
      console.warn('PeerJS message send failed:', e);
      return false;
    }
  }

  startCall(
    remoteId: string,
    stream: MediaStream,
    onRemoteStream: (stream: MediaStream) => void,
    options?: Record<string, unknown>
  ): MediaConnection | null {
    if (!this.peer || this.peer.destroyed) return null;
    this.localStream = stream;
    const call = this.peer.call(remoteId, stream, options);
    this.callConnection = call;
    if (call) {
      call.on('stream', onRemoteStream);
    }
    return call;
  }

  endCall(stopTracks = true) {
    if (this.callConnection) {
      try {
        this.callConnection.close();
      } catch {
        // Ignore close error
      }
      this.callConnection = null;
    }
    if (stopTracks && this.localStream) {
      this.localStream.getTracks().forEach((track) => track.stop());
      this.localStream = null;
    }
    this.onCallEnded?.();
  }

  disconnectChat(graceMs = 0) {
    this.pendingConnect = undefined;
    this.clearConnectionTimers();
    if (this.connection) {
      const connToClose = this.connection;
      this.connection = null;
      const closeConn = () => {
        try {
          connToClose.close();
        } catch {
          // Ignore close error
        }
      };
      if (graceMs > 0) {
        setTimeout(closeConn, graceMs);
      } else {
        closeConn();
      }
    }
    this.endCall(true);
  }

  destroy() {
    this.isDestroyed = true;
    this.clearInitTimeout();
    this.clearSignalingReconnectTimer();
    this.disconnectChat();
    if (this.peer) {
      const peerToDestroy = this.peer;
      this.peer = null;
      try {
        peerToDestroy.destroy();
      } catch {
        // Ignore destroy error
      }
    }
  }
}

export const peerEngine = new PeerEngine();
