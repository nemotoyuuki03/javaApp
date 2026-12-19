(function (global) {
  const RoomState = {
    // ルームIDを安全な文字列に整形して未定義時のフォールバックを防ぐ。
    normalizeRoomId(roomId = 'general', fallback = 'general') {
      const normalized = roomId && String(roomId).trim() ? String(roomId).trim() : fallback;
      return normalized || fallback;
    },

    // 未読数マップを常に数値ベースで安全に正規化する。
    normalizeUnreadMap(unreadCounts = {}) {
      const normalized = {};

      for (const [roomId, value] of Object.entries(unreadCounts || {})) {
        const safeRoomId = this.normalizeRoomId(roomId, roomId);
        normalized[safeRoomId] = Number(value) || 0;
      }

      return normalized;
    },

    // 指定ルームの未読数を取得して、存在しない場合は 0 を返す。
    getUnreadCount(unreadCounts = {}, roomId = 'general') {
      const normalized = this.normalizeUnreadMap(unreadCounts);
      return Number(normalized[this.normalizeRoomId(roomId)] || 0);
    },

    // 指定ルームの未読数を更新して、保存後のマップを返す。
    setUnreadCount(unreadCounts = {}, roomId = 'general', count = 0) {
      const normalized = this.normalizeUnreadMap(unreadCounts);
      const safeRoomId = this.normalizeRoomId(roomId);
      normalized[safeRoomId] = Number(count) || 0;
      return normalized;
    },

    // ルームを既読にして未読数を 0 に戻す。
    clearUnreadCount(unreadCounts = {}, roomId = 'general') {
      return this.setUnreadCount(unreadCounts, roomId, 0);
    },

    // ルーム一覧から未読数の初期値 0 を作成する。
    createRoomCounts(rooms = []) {
      const nextCounts = {};
      for (const room of rooms) {
        nextCounts[this.normalizeRoomId(room && room.id ? room.id : room)] = 0;
      }
      return nextCounts;
    },
  };

  global.RoomState = RoomState;
})(window);
