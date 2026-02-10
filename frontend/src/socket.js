import { io } from 'socket.io-client';

export const socket = io({
  withCredentials: true, //przesylanie cookies
  autoConnect: false, //nie laczy sie od razu
});