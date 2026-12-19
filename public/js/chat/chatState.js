(function (global) {
  class ChatState {
    // アプリ全体のユーザー情報と部屋状態を初期化する。
    constructor() {
      this.user = null;
      this.rooms = [];
      this.roomId = 'general';
      this.socket = null;
      this.lastView = { roomId: null, scrollPosition: 0 };
      this.unreadCounts = {};
    }

    // 指定ルームの未読数を返す。未設定なら 0 を返す。
    getUnreadCount(roomId = this.roomId) {
      return RoomState.getUnreadCount(this.unreadCounts, roomId);
    }

    // 指定ルームを既読として未読数を 0 に戻す。
    markRoomAsRead(roomId = this.roomId) {
      this.unreadCounts = RoomState.clearUnreadCount(this.unreadCounts, roomId);
      return this.unreadCounts;
    }

    // 現在の部屋一覧から未読数の初期マップを再生成する。
    resetUnreadCounts() {
      this.unreadCounts = RoomState.createRoomCounts(this.rooms);
      return this.unreadCounts;
    }
  }

  global.ChatState = ChatState;
})(window);
