import {isTrustedApiRequest} from './apiTrust';
import { io } from 'socket.io-client';

const SOCKET_URL = (__EQUITYSAAR_SOCKET_URL__ || window.location.origin);

class SocketService {
  constructor() {
    this.socket = null;
    this.connected = false;
  }

  connect(profile,token) {
    if(!profile || !token || !isTrustedApiRequest({url:SOCKET_URL},window.location.href,
      !import.meta.env.PROD,({url})=>{
        const target=new URL('/api',new URL(url,window.location.href));
        if(target.protocol==='ws:')target.protocol='http:';
        if(target.protocol==='wss:')target.protocol='https:';
        return target.href;
      }))return null;
    if (this.socket) {
      return this.socket;
    }

    this.socket = io(SOCKET_URL, {
      auth:{profile,token},
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 3,
      timeout: 8000
    });

    this.socket.on('connect', () => {

      this.connected = true;
    });

    this.socket.on('disconnect', () => {

      this.connected = false;
    });

    this.socket.on('error', (error) => {
      console.error('Socket error:', error);
    });

    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
      this.connected = false;
    }
  }

  subscribe(instruments) {
    if (this.socket && this.connected) {
      this.socket.emit('subscribe', instruments);
    }
  }

  unsubscribe(instruments) {
    if (this.socket && this.connected) {
      this.socket.emit('unsubscribe', instruments);
    }
  }

  on(event, callback) {
    if (this.socket) {
      this.socket.on(event, callback);
    }
  }

  off(event, callback) {
    if (this.socket) {
      this.socket.off(event, callback);
    }
  }

  isConnected() {
    return this.connected;
  }
}

const socketService = new SocketService();
export default socketService;
