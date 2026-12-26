const userSockets = new Map<string, Set<string>>();

export function addOnlineSocket(userId: string, socketId: string): { becameOnline: boolean } {
  let sockets = userSockets.get(userId);
  const becameOnline = !sockets || sockets.size === 0;
  if (!sockets) {
    sockets = new Set<string>();
    userSockets.set(userId, sockets);
  }
  sockets.add(socketId);
  return { becameOnline };
}

export function removeOnlineSocket(userId: string, socketId: string): { becameOffline: boolean } {
  const sockets = userSockets.get(userId);
  if (!sockets) return { becameOffline: false };
  sockets.delete(socketId);
  if (sockets.size === 0) {
    userSockets.delete(userId);
    return { becameOffline: true };
  }
  return { becameOffline: false };
}

export function isUserOnline(userId: string): boolean {
  const sockets = userSockets.get(userId);
  return Boolean(sockets && sockets.size > 0);
}

export function getOnlineUserIds(): string[] {
  return Array.from(userSockets.keys());
}

export function resetPresence(): void {
  userSockets.clear();
}
