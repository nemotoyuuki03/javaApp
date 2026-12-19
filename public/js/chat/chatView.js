(function (global) {
  const ChatView = {
    elements: {
      loginPanel: document.getElementById('login-panel'),
      chatPanel: document.getElementById('chat-panel'),
      loginForm: document.getElementById('login-form'),
      loginError: document.getElementById('login-error'),
      currentUser: document.getElementById('current-user'),
      roomSelect: document.getElementById('room-select'),
      roomList: document.getElementById('room-list'),
      currentRoomName: document.getElementById('current-room-name'),
      messageList: document.getElementById('message-list'),
      messageForm: document.getElementById('message-form'),
      messageInput: document.getElementById('message-input'),
      usernameInput: document.getElementById('username'),
      passwordInput: document.getElementById('password'),
      logoutButton: document.getElementById('logout-button'),
      connectionStatus: document.getElementById('connection-status'),
      demoButtons: document.querySelectorAll('.demo-button'),
      scrollToLatestButton: document.getElementById('scroll-to-latest'),
    },

    // ログインエラー文を画面に表示する。
    setError(message) {
      this.elements.loginError.textContent = message || '';
    },

    // ログイン画面を表示してチャット画面を隠す。
    showLogin() {
      this.elements.loginPanel.classList.remove('hidden');
      this.elements.chatPanel.classList.add('hidden');
    },

    // チャット画面を表示して現在の利用者名を設定する。
    showChat(userName) {
      this.elements.loginPanel.classList.add('hidden');
      this.elements.chatPanel.classList.remove('hidden');
      this.elements.currentUser.textContent = userName || '-';
    },

    // WebSocket接続状態をラベルとドット色で更新する。
    setConnectionStatus(connected, label) {
      const dot = this.elements.connectionStatus.parentElement.querySelector('.status-dot');
      this.elements.connectionStatus.textContent = label || (connected ? '接続中' : '切断');
      dot.classList.toggle('status-online', connected);
      dot.classList.toggle('status-offline', !connected);
    },

    // 現在選択中の部屋名をヘッダーに反映する。
    updateRoomLabel(state) {
      const selectedRoom = state.rooms.find((room) => room.id === state.roomId) || state.rooms[0];
      this.elements.currentRoomName.textContent = selectedRoom ? selectedRoom.name : 'General';
    },

    // メッセージがない場合の案内表示を追加する。
    renderEmptyState() {
      const empty = document.createElement('div');
      empty.className = 'message empty-state';
      empty.textContent = 'まだメッセージがありません。最初の一言を送ってみましょう。';
      this.elements.messageList.appendChild(empty);
    },

    // ルーム一覧を未読数付きで再描画する。
    updateRoomList(state) {
      if (!this.elements.roomList) {
        return;
      }

      this.elements.roomList.replaceChildren();
      for (const room of state.rooms) {
        const unreadCount = state.getUnreadCount(room.id);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'room-item';
        button.classList.toggle('active', state.roomId === room.id);
        button.classList.toggle('has-unread', unreadCount > 0);
        button.dataset.roomId = room.id;

        const nameWrap = document.createElement('span');
        nameWrap.className = 'room-name-wrap';
        const name = document.createElement('span');
        name.className = 'room-name';
        name.textContent = room.name;
        nameWrap.appendChild(name);
        button.appendChild(nameWrap);

        if (unreadCount > 0) {
          const dot = document.createElement('span');
          dot.className = 'unread-dot';
          dot.setAttribute('aria-label', '未読メッセージあり');
          nameWrap.appendChild(dot);

          const badge = document.createElement('span');
          badge.className = 'unread-badge';
          badge.textContent = String(unreadCount);
          button.appendChild(badge);
        }

        button.addEventListener('click', () => {
          window.selectRoom(room.id);
        });
        this.elements.roomList.appendChild(button);
      }
    },

    // ルーム選択ドロップダウンに未読数サフィックスを付けて表示する。
    refreshRoomSelect(state) {
      if (!this.elements.roomSelect) {
        return;
      }

      const options = state.rooms.map((room) => {
        const unreadCount = state.getUnreadCount(room.id);
        const suffix = unreadCount > 0 ? `（${unreadCount}）` : '';
        const option = document.createElement('option');
        option.value = room.id;
        option.textContent = `${room.name}${suffix}`;
        return option;
      });
      this.elements.roomSelect.replaceChildren(...options);

      if (state.roomId) {
        this.elements.roomSelect.value = state.roomId;
      }
    },

    // 一番下に近いときだけ最新メッセージ移動ボタンを表示する。
    updateLatestMessageButton() {
      if (!this.elements.messageList || !this.elements.scrollToLatestButton) {
        return;
      }

      const isNearBottom = this.elements.messageList.scrollHeight - this.elements.messageList.scrollTop - this.elements.messageList.clientHeight < 120;
      this.elements.scrollToLatestButton.classList.toggle('hidden', isNearBottom);
    },

    // 最新メッセージまでスクロールして見える位置を調整する。
    scrollToLatestMessage() {
      if (!this.elements.messageList) {
        return;
      }

      this.elements.messageList.scrollTop = this.elements.messageList.scrollHeight;
      this.updateLatestMessageButton();
    },

    // メッセージを1件追加して表示する。
    appendMessage(message, currentUserName) {
      const username = message.user ?? message.username ?? 'unknown';
      const createdAt = message.createdAt ?? new Date().toISOString();
      const item = document.createElement('div');
      item.className = 'message';
      item.classList.toggle('mine', username === currentUserName);

      const header = document.createElement('div');
      header.className = 'message-header';
      const sender = document.createElement('span');
      sender.textContent = username;
      const time = document.createElement('span');
      time.textContent = new Date(createdAt).toLocaleString('ja-JP');
      header.append(sender, time);

      const content = document.createElement('div');
      content.className = 'message-content';
      content.textContent = message.content ?? '';

      item.append(header, content);
      this.elements.messageList.appendChild(item);
      this.elements.messageList.scrollTop = this.elements.messageList.scrollHeight;
      this.updateLatestMessageButton();
    },

    // 履歴を初期化してメッセージ一覧として再描画する。
    renderHistory(messages, state) {
      this.elements.messageList.replaceChildren();
      if (!messages.length) {
        this.renderEmptyState();
        this.updateLatestMessageButton();
        return;
      }

      messages.forEach((message) => {
        this.appendMessage(message, state.user?.username);
      });

      const scrollPosition = state.lastView.roomId === state.roomId ? state.lastView.scrollPosition : 0;
      this.restoreScrollPosition(scrollPosition);
      this.updateLatestMessageButton();
    },

    // 保存されたスクロール位置を安全に復元する。
    restoreScrollPosition(scrollPosition = 0) {
      if (!this.elements.messageList) {
        return;
      }

      const safePosition = Number.isFinite(Number(scrollPosition)) ? Number(scrollPosition) : 0;
      requestAnimationFrame(() => {
        this.elements.messageList.scrollTop = Math.max(0, safePosition);
      });
    },
  };

  global.ChatView = ChatView;
})(window);
