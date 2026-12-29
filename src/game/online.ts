import type { MoveId, ResolvedMoveId, TurnOutcome } from './types';

export type OnlineRole = 'host' | 'guest';

export type OnlineStatus =
  | 'idle'
  | 'creating'
  | 'waiting'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'error';

export type OnlineMessage =
  | { type: 'HELLO'; nickname: string; rhythmMode: boolean; fighterId?: string }
  | { type: 'START_ROUND'; round: number; rhythmMode: boolean; matchId?: string }
  | { type: 'START_TURN'; turn: number; rhythmMode: boolean }
  | { type: 'MOVE_LOCKED'; turn: number }
  | { type: 'MOVE_SUBMIT'; turn: number; move: ResolvedMoveId }
  | { type: 'TURN_RESULT'; outcome: TurnOutcome }
  | { type: 'REMATCH_REQUEST'; fromRound?: number }
  | { type: 'SYNC_REQUEST' }
  | { type: 'EMOTE'; text: string };

type InternalEnvelope =
  | { sender: string; kind: 'JOIN_REQ' }
  | { sender: string; kind: 'JOIN_ACK'; target: string }
  | { sender: string; kind: 'JOIN_CONFIRM'; target: string }
  | { sender: string; kind: 'PING' }
  | { sender: string; kind: 'LEAVE' }
  | { sender: string; kind: 'APP'; msg: OnlineMessage };

interface BrokerConfig {
  url: string;
  handshakeTimeoutMs: number;
}

// Public WSS MQTT brokers (works through mobile 5G/LTE NAT & KakaoTalk in-app browser!)
const BROKERS: BrokerConfig[] = [
  { url: 'wss://broker.emqx.io:8084/mqtt', handshakeTimeoutMs: 7500 },
  { url: 'wss://broker.hivemq.com:8884/mqtt', handshakeTimeoutMs: 11000 },
];

const TOPIC_PREFIX = 'db-kiclash/v2/room/';
const JOIN_TIMEOUT_MS = 20000;
const PROBE_DELAY_MS = 4500;

export function generateRoomCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function extractRoomCode(raw: string): string {
  const match = raw.match(/[?&#]room=(\d{4})/);
  if (match) return match[1];
  return raw.replace(/\D/g, '').slice(0, 4);
}

// --- Minimal zero-dependency MQTT 3.1.1 packet encoder/decoder ---
function encodeRemainingLength(len: number): number[] {
  const out: number[] = [];
  let x = len;
  do {
    let digit = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) digit |= 128;
    out.push(digit);
  } while (x > 0);
  return out;
}

function encodeUtf8String(str: string): number[] {
  const bytes = new TextEncoder().encode(str);
  return [(bytes.length >> 8) & 0xff, bytes.length & 0xff, ...bytes];
}

function buildConnectPacket(clientId: string): Uint8Array<ArrayBuffer> {
  // Protocol Name "MQTT", Level 4 (3.1.1), Clean Session (0x02), KeepAlive 60s (0x003c)
  const varHeader = [0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, 0x04, 0x02, 0x00, 0x3c];
  const payload = encodeUtf8String(clientId);
  return new Uint8Array([
    0x10,
    ...encodeRemainingLength(varHeader.length + payload.length),
    ...varHeader,
    ...payload,
  ]);
}

function buildSubscribePacket(packetId: number, topic: string): Uint8Array<ArrayBuffer> {
  const varHeader = [(packetId >> 8) & 0xff, packetId & 0xff];
  const payload = [...encodeUtf8String(topic), 0x00]; // QoS 0
  return new Uint8Array([
    0x82,
    ...encodeRemainingLength(varHeader.length + payload.length),
    ...varHeader,
    ...payload,
  ]);
}

function buildPublishPacket(topic: string, text: string): Uint8Array<ArrayBuffer> {
  const topicBytes = encodeUtf8String(topic);
  const msgBytes = new TextEncoder().encode(text);
  const remLen = topicBytes.length + msgBytes.length;
  const lenBytes = encodeRemainingLength(remLen);
  const out = new Uint8Array(new ArrayBuffer(1 + lenBytes.length + remLen));
  let offset = 0;
  out[offset++] = 0x30; // PUBLISH QoS 0
  out.set(lenBytes, offset);
  offset += lenBytes.length;
  out.set(topicBytes, offset);
  offset += topicBytes.length;
  out.set(msgBytes, offset);
  return out;
}

const PINGREQ_PACKET = new Uint8Array([0xc0, 0x00]);

interface ParsedPacket {
  type: number;
  connackCode?: number;
  payload?: string;
}

function concatUint8(a: Uint8Array, b: Uint8Array): Uint8Array {
  if (a.length === 0) return b;
  const merged = new Uint8Array(a.length + b.length);
  merged.set(a, 0);
  merged.set(b, a.length);
  return merged;
}

function parseMqttPackets(u: Uint8Array): { packets: ParsedPacket[]; consumed: number } {
  const packets: ParsedPacket[] = [];
  let offset = 0;

  while (offset < u.length) {
    const header = u[offset];
    const packetType = header & 0xf0;
    let i = offset + 1;
    let mult = 1;
    let remLen = 0;
    let complete = false;

    while (i < u.length) {
      const b = u[i++];
      remLen += (b & 0x7f) * mult;
      if ((b & 0x80) === 0) {
        complete = true;
        break;
      }
      mult *= 128;
      if (mult > 128 * 128 * 128) break;
    }

    if (!complete || i + remLen > u.length) break;

    const bodyStart = i;
    const bodyEnd = i + remLen;

    if (packetType === 0x20 && remLen >= 2) {
      packets.push({ type: packetType, connackCode: u[bodyStart + 1] });
    } else if (packetType === 0x30 && remLen >= 2) {
      const topicLen = (u[bodyStart] << 8) | u[bodyStart + 1];
      let pStart = bodyStart + 2 + topicLen;
      const qos = (header >> 1) & 0x03;
      if (qos > 0) pStart += 2; // Packet ID
      if (pStart <= bodyEnd) {
        const text = new TextDecoder().decode(u.slice(pStart, bodyEnd));
        packets.push({ type: packetType, payload: text });
      }
    } else {
      packets.push({ type: packetType });
    }

    offset = bodyEnd;
  }

  return { packets, consumed: offset };
}

export interface OnlineCallbacks {
  onStatusChange: (status: OnlineStatus, message?: string) => void;
  onMessage: (msg: OnlineMessage) => void;
  onPeerDisconnect: () => void;
}

export class OnlineRoomManager {
  private ws: WebSocket | null = null;
  private probeWs: WebSocket | null = null;
  private role: OnlineRole = 'host';
  private roomCode = '';
  private clientId: string;
  private peerId: string | null = null;
  private connected = false;
  private destroyed = false;
  private callbacks: OnlineCallbacks;

  private brokerIndex = 0;
  private triedBrokers = new Set<number>();
  private hostReconnectAttempts = 0;
  private peerPacketSeenAfterConnect = false;

  private mqttPingTimer: number | null = null;
  private livenessCheckTimer: number | null = null;
  private hostReconnectTimer: number | null = null;
  private joinRetryTimer: number | null = null;
  private joinTimeoutTimer: number | null = null;
  private probeDelayTimer: number | null = null;
  private probeRetryTimer: number | null = null;
  private confirmRetryTimer: number | null = null;
  private peerHeartbeatTimer: number | null = null;
  private lastPeerSeen = 0;

  private handleVisibilityOrFocus: () => void;
  private handleNetworkOnline: () => void;

  constructor(callbacks: OnlineCallbacks) {
    this.callbacks = callbacks;
    this.clientId = `db_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

    this.handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      this.ensureConnectionAlive();
    };

    this.handleNetworkOnline = () => {
      this.ensureConnectionAlive();
    };

    if (typeof window !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityOrFocus);
      window.addEventListener('focus', this.handleVisibilityOrFocus);
      window.addEventListener('online', this.handleNetworkOnline);
    }
  }

  public getRole(): OnlineRole {
    return this.role;
  }

  public getRoomCode(): string {
    return this.roomCode;
  }

  public getBrokerIndex(): number {
    return this.brokerIndex;
  }

  public isDestroyed(): boolean {
    return this.destroyed;
  }

  public isConnected(): boolean {
    return this.connected && this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  private getTopic(): string {
    return `${TOPIC_PREFIX}${this.roomCode}`;
  }

  public createRoom(code?: string) {
    this.cleanupSocketsAndTimers();
    this.destroyed = false;
    this.role = 'host';
    this.roomCode = code ? extractRoomCode(code) || generateRoomCode() : generateRoomCode();
    this.peerId = null;
    this.connected = false;
    this.brokerIndex = 0;
    this.triedBrokers.clear();
    this.hostReconnectAttempts = 0;
    this.callbacks.onStatusChange('creating', '방 생성 중...');
    this.connectPrimaryBroker();
  }

  public joinRoom(rawCode: string, preferredBrokerIndex?: number) {
    this.cleanupSocketsAndTimers();
    this.destroyed = false;
    const cleaned = extractRoomCode(rawCode);
    if (cleaned.length !== 4) {
      this.callbacks.onStatusChange('error', '4자리 숫자 방 코드를 입력해주세요.');
      return;
    }

    this.role = 'guest';
    this.roomCode = cleaned;
    this.peerId = null;
    this.connected = false;
    this.brokerIndex =
      preferredBrokerIndex !== undefined &&
      preferredBrokerIndex >= 0 &&
      preferredBrokerIndex < BROKERS.length
        ? preferredBrokerIndex
        : 0;
    this.triedBrokers.clear();
    this.callbacks.onStatusChange('connecting', `방 #${cleaned}에 연결 중...`);
    this.startGuestJoinTimeout();
    this.connectPrimaryBroker();
  }

  /** Called when tab returns from background (e.g. after sharing invite link in KakaoTalk) */
  private ensureConnectionAlive() {
    if (this.destroyed || !this.roomCode) return;

    if (this.role === 'host' && !this.connected) {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        if (this.hostReconnectTimer !== null) {
          window.clearTimeout(this.hostReconnectTimer);
          this.hostReconnectTimer = null;
        }
        this.hostReconnectAttempts = 0;
        this.triedBrokers.clear();
        this.connectPrimaryBroker();
        return;
      }

      // Socket claims OPEN, but mobile OS often leaves TCP half-open after app switch.
      // Send MQTT PINGREQ and force-reconnect if no packet arrives within 2.5s!
      try {
        this.ws.send(PINGREQ_PACKET);
      } catch {
        this.forceReconnectHost();
        return;
      }
      if (this.livenessCheckTimer !== null) {
        window.clearTimeout(this.livenessCheckTimer);
      }
      this.livenessCheckTimer = window.setTimeout(() => {
        this.livenessCheckTimer = null;
        if (!this.destroyed && this.role === 'host' && !this.connected) {
          this.forceReconnectHost();
        }
      }, 2500);
    } else if (this.role === 'guest' && !this.connected && this.joinTimeoutTimer !== null) {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        this.triedBrokers.clear();
        this.connectPrimaryBroker();
      }
    }
  }

  private forceReconnectHost() {
    if (this.destroyed || this.role !== 'host' || this.connected) return;
    this.closeSocket(this.ws);
    this.ws = null;
    this.triedBrokers.clear();
    this.connectPrimaryBroker();
  }

  private connectPrimaryBroker() {
    if (this.destroyed) return;
    this.closeSocket(this.ws);
    this.ws = null;

    const idx = this.brokerIndex;
    this.triedBrokers.add(idx);
    const broker = BROKERS[idx];

    let settled = false;
    let rxBuf: Uint8Array = new Uint8Array(0);
    const ws = new WebSocket(broker.url, ['mqtt']);
    ws.binaryType = 'arraybuffer';
    this.ws = ws;

    const handshakeGuard = window.setTimeout(() => {
      if (settled || ws !== this.ws || this.destroyed) return;
      settled = true;
      this.closeSocket(ws);
      this.ws = null;
      this.tryNextBrokerOrFail();
    }, broker.handshakeTimeoutMs);

    ws.onopen = () => {
      if (ws !== this.ws || this.destroyed) return;
      try {
        ws.send(buildConnectPacket(this.clientId));
      } catch {
        if (!settled) {
          settled = true;
          window.clearTimeout(handshakeGuard);
          this.closeSocket(ws);
          this.ws = null;
          this.tryNextBrokerOrFail();
        }
      }
    };

    ws.onmessage = (event) => {
      if (ws !== this.ws || this.destroyed) return;
      if (!(event.data instanceof ArrayBuffer)) return;

      // Any incoming MQTT frame confirms socket liveness
      if (this.livenessCheckTimer !== null) {
        window.clearTimeout(this.livenessCheckTimer);
        this.livenessCheckTimer = null;
      }

      rxBuf = concatUint8(rxBuf, new Uint8Array(event.data));
      const { packets, consumed } = parseMqttPackets(rxBuf);
      if (consumed > 0) {
        rxBuf = rxBuf.slice(consumed);
      }

      for (const pkt of packets) {
        if (pkt.type === 0x20) {
          // CONNACK
          if (pkt.connackCode !== 0) {
            if (!settled) {
              settled = true;
              window.clearTimeout(handshakeGuard);
              this.closeSocket(ws);
              this.ws = null;
              this.tryNextBrokerOrFail();
            }
            return;
          }
          try {
            ws.send(buildSubscribePacket(1, this.getTopic()));
          } catch {
            // handled by onclose
          }
          this.startMqttKeepAlive();
        } else if (pkt.type === 0x90) {
          // SUBACK -> Fully subscribed & ready!
          if (!settled) {
            settled = true;
            window.clearTimeout(handshakeGuard);
            this.hostReconnectAttempts = 0;
            this.onPrimarySubscribed();
          }
        } else if (pkt.type === 0x30 && pkt.payload) {
          this.handleRawPayload(pkt.payload, ws, idx);
        }
      }
    };

    ws.onerror = () => {
      if (ws !== this.ws || this.destroyed) return;
      if (!settled) {
        settled = true;
        window.clearTimeout(handshakeGuard);
        this.closeSocket(ws);
        this.ws = null;
        this.tryNextBrokerOrFail();
      }
    };

    ws.onclose = () => {
      if (ws !== this.ws || this.destroyed) return;
      window.clearTimeout(handshakeGuard);
      this.ws = null;

      if (!settled) {
        settled = true;
        this.tryNextBrokerOrFail();
        return;
      }

      if (this.connected) {
        this.connected = false;
        this.clearTimers();
        this.callbacks.onStatusChange('disconnected', '서버 연결이 끊어졌습니다.');
        this.callbacks.onPeerDisconnect();
        return;
      }

      // Host dropped while waiting (e.g. switched to KakaoTalk to share invite link): auto-reconnect!
      if (this.role === 'host') {
        this.scheduleHostReconnect();
        return;
      }

      // Guest dropped while still searching for host: reconnect if join timeout hasn't expired
      if (this.role === 'guest' && this.joinTimeoutTimer !== null) {
        this.hostReconnectTimer = window.setTimeout(() => {
          this.hostReconnectTimer = null;
          if (!this.destroyed && !this.connected && this.joinTimeoutTimer !== null) {
            this.connectPrimaryBroker();
          }
        }, 700);
      }
    };
  }

  private scheduleHostReconnect() {
    if (this.destroyed || this.role !== 'host' || this.connected) return;
    if (this.hostReconnectTimer !== null) window.clearTimeout(this.hostReconnectTimer);

    const delay = Math.min(3000, 600 + this.hostReconnectAttempts * 900);
    this.hostReconnectAttempts += 1;

    this.hostReconnectTimer = window.setTimeout(() => {
      this.hostReconnectTimer = null;
      if (this.destroyed || this.connected) return;
      this.triedBrokers.clear();
      this.connectPrimaryBroker();
    }, delay);
  }

  private tryNextBrokerOrFail() {
    if (this.destroyed) return;

    const nextIdx = BROKERS.findIndex((_, i) => !this.triedBrokers.has(i));
    if (nextIdx !== -1) {
      this.brokerIndex = nextIdx;
      this.connectPrimaryBroker();
      return;
    }

    // If Host was already waiting and temporarily lost internet, keep retrying silently in background
    if (this.role === 'host' && this.hostReconnectAttempts > 0 && this.hostReconnectAttempts < 8) {
      this.scheduleHostReconnect();
      return;
    }

    this.clearTimers();
    this.callbacks.onStatusChange(
      'error',
      '실시간 서버에 접속할 수 없습니다. 인터넷 연결을 확인하고 다시 시도해주세요.'
    );
  }

  /**
   * Guest backup probe: if no Host responds on primary broker within PROBE_DELAY_MS,
   * also probe the alternate broker in parallel so Host & Guest NEVER split-brain!
   */
  private startGuestBackupProbe() {
    if (this.destroyed || this.connected || this.role !== 'guest') return;
    if (BROKERS.length < 2) return;

    const altIndex = (this.brokerIndex + 1) % BROKERS.length;
    const altBroker = BROKERS[altIndex];
    const probeClientId = `${this.clientId}_p`;

    this.closeSocket(this.probeWs);
    let rxBuf: Uint8Array = new Uint8Array(0);
    const pws = new WebSocket(altBroker.url, ['mqtt']);
    pws.binaryType = 'arraybuffer';
    this.probeWs = pws;

    pws.onopen = () => {
      if (pws !== this.probeWs || this.destroyed || this.connected) return;
      try {
        pws.send(buildConnectPacket(probeClientId));
      } catch {
        this.closeSocket(pws);
      }
    };

    pws.onmessage = (event) => {
      if (pws !== this.probeWs || this.destroyed) return;
      if (!(event.data instanceof ArrayBuffer)) return;

      rxBuf = concatUint8(rxBuf, new Uint8Array(event.data));
      const { packets, consumed } = parseMqttPackets(rxBuf);
      if (consumed > 0) rxBuf = rxBuf.slice(consumed);

      for (const pkt of packets) {
        if (pkt.type === 0x20) {
          if (pkt.connackCode !== 0) {
            this.closeSocket(pws);
            return;
          }
          try {
            pws.send(buildSubscribePacket(2, this.getTopic()));
          } catch {
            this.closeSocket(pws);
          }
        } else if (pkt.type === 0x90) {
          const sendProbeJoin = () => {
            if (this.connected || this.destroyed || pws !== this.probeWs) return;
            this.publishEnvelopeOnSocket(pws, { sender: this.clientId, kind: 'JOIN_REQ' });
          };
          sendProbeJoin();
          if (this.probeRetryTimer !== null) window.clearInterval(this.probeRetryTimer);
          this.probeRetryTimer = window.setInterval(sendProbeJoin, 1000);
        } else if (pkt.type === 0x30 && pkt.payload) {
          this.handleRawPayload(pkt.payload, pws, altIndex);
        }
      }
    };

    pws.onerror = () => {
      if (pws === this.probeWs) {
        this.closeSocket(pws);
        this.probeWs = null;
      }
    };

    pws.onclose = () => {
      if (pws === this.probeWs) {
        this.probeWs = null;
        if (this.probeRetryTimer !== null) {
          window.clearInterval(this.probeRetryTimer);
          this.probeRetryTimer = null;
        }
      }
    };
  }

  private promoteProbeSocket(pws: WebSocket, altBrokerIndex: number) {
    const oldPrimary = this.ws;
    this.probeWs = null;
    if (this.probeRetryTimer !== null) {
      window.clearInterval(this.probeRetryTimer);
      this.probeRetryTimer = null;
    }

    // Re-bind handlers on promoted socket as primary
    let rxBuf: Uint8Array = new Uint8Array(0);
    this.ws = pws;
    this.brokerIndex = altBrokerIndex;

    pws.onmessage = (event) => {
      if (pws !== this.ws || this.destroyed) return;
      if (!(event.data instanceof ArrayBuffer)) return;
      rxBuf = concatUint8(rxBuf, new Uint8Array(event.data));
      const { packets, consumed } = parseMqttPackets(rxBuf);
      if (consumed > 0) rxBuf = rxBuf.slice(consumed);
      for (const pkt of packets) {
        if (pkt.type === 0x30 && pkt.payload) {
          this.handleRawPayload(pkt.payload, pws, altBrokerIndex);
        }
      }
    };

    pws.onerror = () => {};
    pws.onclose = () => {
      if (pws !== this.ws || this.destroyed) return;
      this.ws = null;
      if (this.connected) {
        this.connected = false;
        this.clearTimers();
        this.callbacks.onStatusChange('disconnected', '서버 연결이 끊어졌습니다.');
        this.callbacks.onPeerDisconnect();
      }
    };

    this.closeSocket(oldPrimary);
    this.startMqttKeepAlive();
  }

  private startMqttKeepAlive() {
    if (this.mqttPingTimer !== null) window.clearInterval(this.mqttPingTimer);
    this.mqttPingTimer = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        try {
          this.ws.send(PINGREQ_PACKET);
        } catch {
          // handled by onclose
        }
      }
    }, 20000);
  }

  private startPeerHeartbeat() {
    this.lastPeerSeen = Date.now();
    if (this.peerHeartbeatTimer !== null) window.clearInterval(this.peerHeartbeatTimer);
    this.peerHeartbeatTimer = window.setInterval(() => {
      if (!this.connected) return;
      this.publishEnvelope({ sender: this.clientId, kind: 'PING' });
      if (Date.now() - this.lastPeerSeen > 20000) {
        this.connected = false;
        this.clearTimers();
        this.callbacks.onStatusChange('disconnected', '상대방과의 연결이 끊어졌습니다.');
        this.callbacks.onPeerDisconnect();
      }
    }, 4000);
  }

  private startGuestJoinTimeout() {
    if (this.joinTimeoutTimer !== null) window.clearTimeout(this.joinTimeoutTimer);
    this.joinTimeoutTimer = window.setTimeout(() => {
      this.joinTimeoutTimer = null;
      if (!this.connected && !this.destroyed) {
        this.cleanupSocketsAndTimers();
        this.callbacks.onStatusChange(
          'error',
          `방 #${this.roomCode}에 호스트가 없습니다! 친구가 방 대기 화면을 열어둔 상태인지 확인 후 다시 시도해주세요.`
        );
      }
    }, JOIN_TIMEOUT_MS);
  }

  private onPrimarySubscribed() {
    if (this.role === 'host') {
      this.callbacks.onStatusChange('waiting', `방 코드 ${this.roomCode} 대기 중`);
      return;
    }

    // Guest repeatedly announces JOIN_REQ until Host replies with JOIN_ACK
    const sendJoin = () => {
      if (this.connected || this.destroyed) return;
      this.publishEnvelope({ sender: this.clientId, kind: 'JOIN_REQ' });
    };
    sendJoin();

    if (this.joinRetryTimer !== null) window.clearInterval(this.joinRetryTimer);
    this.joinRetryTimer = window.setInterval(sendJoin, 800);

    // If no reply after PROBE_DELAY_MS, also probe backup broker in parallel
    if (this.probeDelayTimer !== null) window.clearTimeout(this.probeDelayTimer);
    this.probeDelayTimer = window.setTimeout(() => {
      this.probeDelayTimer = null;
      if (!this.connected && !this.destroyed) {
        this.startGuestBackupProbe();
      }
    }, PROBE_DELAY_MS);
  }

  private handleRawPayload(raw: string, sourceWs: WebSocket, sourceBrokerIdx: number) {
    let env: InternalEnvelope;
    try {
      env = JSON.parse(raw) as InternalEnvelope;
    } catch {
      return;
    }
    if (!env || env.sender === this.clientId) return;

    // 1. Host receives JOIN_REQ -> reply JOIN_ACK (do not permanently lock room until JOIN_CONFIRM!)
    if (env.kind === 'JOIN_REQ' && this.role === 'host') {
      if (!this.connected || this.peerId === env.sender) {
        this.publishEnvelopeOnSocket(sourceWs, {
          sender: this.clientId,
          kind: 'JOIN_ACK',
          target: env.sender,
        });
      }
      return;
    }

    // 2. Guest receives JOIN_ACK -> promote socket if needed, confirm connection!
    if (env.kind === 'JOIN_ACK' && this.role === 'guest') {
      if (env.target !== this.clientId || this.connected) return;

      if (sourceWs === this.probeWs) {
        this.promoteProbeSocket(sourceWs, sourceBrokerIdx);
      } else {
        this.closeSocket(this.probeWs);
        this.probeWs = null;
      }

      this.peerId = env.sender;
      this.connected = true;
      this.peerPacketSeenAfterConnect = false;
      this.clearJoinTimers();

      const sendConfirm = () => {
        if (!this.connected || this.destroyed) return;
        this.publishEnvelope({
          sender: this.clientId,
          kind: 'JOIN_CONFIRM',
          target: env.sender,
        });
      };
      sendConfirm();
      // Send one safety retry in case QoS 0 dropped first confirm
      this.confirmRetryTimer = window.setTimeout(() => {
        this.confirmRetryTimer = null;
        if (!this.peerPacketSeenAfterConnect && this.connected && !this.destroyed) {
          sendConfirm();
        }
      }, 450);

      this.startPeerHeartbeat();
      this.callbacks.onStatusChange('connected', '대전 상대 연결 완료!');
      return;
    }

    // 3. Host receives JOIN_CONFIRM -> finalize 3-way handshake!
    if (env.kind === 'JOIN_CONFIRM' && this.role === 'host') {
      if (env.target !== this.clientId) return;
      if (!this.connected) {
        this.peerId = env.sender;
        this.connected = true;
        if (this.hostReconnectTimer !== null) {
          window.clearTimeout(this.hostReconnectTimer);
          this.hostReconnectTimer = null;
        }
        if (this.livenessCheckTimer !== null) {
          window.clearTimeout(this.livenessCheckTimer);
          this.livenessCheckTimer = null;
        }
        this.startPeerHeartbeat();
        this.callbacks.onStatusChange('connected', '대전 상대 연결 완료!');
      } else if (this.peerId === env.sender) {
        this.lastPeerSeen = Date.now();
      }
      return;
    }

    // Ignore all post-handshake packets until connected & matching peerId
    if (!this.connected || (this.peerId && env.sender !== this.peerId)) return;
    this.lastPeerSeen = Date.now();
    this.peerPacketSeenAfterConnect = true;

    if (env.kind === 'LEAVE') {
      this.connected = false;
      this.clearTimers();
      this.callbacks.onStatusChange('disconnected', '상대방이 방을 나갔습니다.');
      this.callbacks.onPeerDisconnect();
      return;
    }

    if (env.kind === 'APP' && env.msg) {
      this.callbacks.onMessage(env.msg);
    }
  }

  private publishEnvelopeOnSocket(sock: WebSocket | null, env: InternalEnvelope) {
    if (!sock || sock.readyState !== WebSocket.OPEN) return;
    try {
      sock.send(buildPublishPacket(this.getTopic(), JSON.stringify(env)));
    } catch {
      // ignore
    }
  }

  private publishEnvelope(env: InternalEnvelope) {
    this.publishEnvelopeOnSocket(this.ws, env);
  }

  public send(msg: OnlineMessage) {
    if (!this.isConnected()) return;
    this.publishEnvelope({ sender: this.clientId, kind: 'APP', msg });
  }

  public sendMoveLocked(turn: number) {
    this.send({ type: 'MOVE_LOCKED', turn });
  }

  public sendMoveSubmit(turn: number, move: MoveId | 'timeout') {
    this.send({ type: 'MOVE_SUBMIT', turn, move });
  }

  private clearJoinTimers() {
    if (this.joinRetryTimer !== null) {
      window.clearInterval(this.joinRetryTimer);
      this.joinRetryTimer = null;
    }
    if (this.joinTimeoutTimer !== null) {
      window.clearTimeout(this.joinTimeoutTimer);
      this.joinTimeoutTimer = null;
    }
    if (this.probeDelayTimer !== null) {
      window.clearTimeout(this.probeDelayTimer);
      this.probeDelayTimer = null;
    }
    if (this.probeRetryTimer !== null) {
      window.clearInterval(this.probeRetryTimer);
      this.probeRetryTimer = null;
    }
  }

  private clearTimers() {
    this.clearJoinTimers();
    if (this.mqttPingTimer !== null) {
      window.clearInterval(this.mqttPingTimer);
      this.mqttPingTimer = null;
    }
    if (this.livenessCheckTimer !== null) {
      window.clearTimeout(this.livenessCheckTimer);
      this.livenessCheckTimer = null;
    }
    if (this.hostReconnectTimer !== null) {
      window.clearTimeout(this.hostReconnectTimer);
      this.hostReconnectTimer = null;
    }
    if (this.confirmRetryTimer !== null) {
      window.clearTimeout(this.confirmRetryTimer);
      this.confirmRetryTimer = null;
    }
    if (this.peerHeartbeatTimer !== null) {
      window.clearInterval(this.peerHeartbeatTimer);
      this.peerHeartbeatTimer = null;
    }
  }

  private closeSocket(sock: WebSocket | null) {
    if (!sock) return;
    try {
      sock.onopen = null;
      sock.onmessage = null;
      sock.onerror = null;
      sock.onclose = null;
      sock.close();
    } catch {
      // ignore
    }
  }

  private cleanupSocketsAndTimers() {
    this.clearTimers();
    if (this.ws) {
      if (this.connected && this.ws.readyState === WebSocket.OPEN) {
        this.publishEnvelope({ sender: this.clientId, kind: 'LEAVE' });
      }
      this.closeSocket(this.ws);
      this.ws = null;
    }
    if (this.probeWs) {
      this.closeSocket(this.probeWs);
      this.probeWs = null;
    }
    this.connected = false;
  }

  public destroy() {
    this.destroyed = true;
    this.cleanupSocketsAndTimers();
    if (typeof window !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityOrFocus);
      window.removeEventListener('focus', this.handleVisibilityOrFocus);
      window.removeEventListener('online', this.handleNetworkOnline);
    }
  }
}
