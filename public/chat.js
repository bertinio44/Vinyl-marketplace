const $ = selector => document.querySelector(selector);
const statusLine = $('#status');
const log = $('article');
const chats = $('#chats');
const listings = $('#listing');
const messages = new Map();
let token, me, socket, current;
let generation = 0;

async function request(path, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch('/api/v1' + path, {
    method: body ? 'POST' : 'GET', headers, body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error('Requête refusée (' + response.status + '). Vérifiez vos accès.');
  return response.json();
}

function report(error) {
  statusLine.textContent = error.message;
}

function render() {
  log.replaceChildren();
  const sorted = [...messages.values()].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  for (const msg of sorted) {
    const row = document.createElement('p');
    if (msg.from === me.id) row.className = 'mine';
    row.textContent = new Date(msg.createdAt).toLocaleString('fr-FR') + ' · ' + msg.text;
    log.append(row);
  }
  log.scrollTop = log.scrollHeight;
}

async function selectChat(id) {
  const version = ++generation;
  if (current && current !== id) socket.emit('leave_room', current);
  current = id;
  $('#send button').disabled = true;
  $('#text').value = '';
  messages.clear();
  log.replaceChildren();
  if (!id) {
    statusLine.textContent = 'Ouvrez une discussion ou actualisez pour voir les nouvelles conversations.';
    return;
  }
  // Subscribe before reading history so messages arriving during the GET are kept.
  const result = await socket.timeout(5000).emitWithAck('join_room', id);
  if (version !== generation) return;
  if (!result.ok) throw new Error('Accès à cette conversation refusé.');
  const history = await request('/chats/' + id + '/messages');
  if (version !== generation) return;
  for (const msg of history) messages.set(msg.id, msg);
  render();
  $('#send button').disabled = false;
  statusLine.textContent = 'Connecté';
  window.history.replaceState(null, '', '/chat/' + id);
}

async function refresh(preferred = current) {
  const version = ++generation;
  const [rooms, records] = await Promise.all([request('/chats'), request('/listings')]);
  if (version !== generation) return;
  listings.replaceChildren(new Option('Choisir un vinyle', ''));
  for (const item of records) {
    if (item.sellerId !== me.id) listings.add(new Option(item.vinyl.artist + ' · ' + item.vinyl.title, item.id));
  }
  chats.replaceChildren();
  for (const room of rooms) {
    chats.add(new Option(room.vinyl.title + ' · ' + room.peer + ' · ' + room.id.slice(-6), room.id));
  }
  if (rooms.some(room => room.id === preferred)) chats.value = preferred;
  await selectChat(chats.value);
}

function logout() {
  generation++;
  socket?.disconnect();
  token = me = socket = current = null;
  messages.clear();
  for (const element of [log, chats, listings, $('#me')]) element.replaceChildren();
  $('#text').value = '';
  $('section').hidden = true;
  $('#login').hidden = false;
  $('main').dataset.chatId = '';
  window.history.replaceState(null, '', '/chat/');
  statusLine.textContent = 'Session fermée.';
}

$('#login').onsubmit = async event => {
  event.preventDefault();
  $('#login button').disabled = true;
  try {
    const credentials = Object.fromEntries(new FormData(event.target));
    token = (await request('/auth/login', credentials)).token;
    event.target.reset();
    me = await request('/auth/me');
    $('#me').textContent = me.username;
    $('#login').hidden = true;
    $('section').hidden = false;
    socket = io({ auth: { token } });
    socket.on('connect', () => refresh(current || $('main').dataset.chatId).catch(report));
    socket.on('connect_error', error => {
      if (!socket.active) logout();
      report(error);
    });
    socket.on('disconnect', reason => {
      $('#send button').disabled = true;
      statusLine.textContent = 'Connexion interrompue.';
      if (reason === 'io server disconnect') logout();
    });
    socket.on('new_message', msg => {
      if (msg.chatId !== current) return;
      messages.set(msg.id, msg);
      render();
    });
  } catch (error) { report(error); }
  finally { $('#login button').disabled = false; }
};

$('#open').onsubmit = async event => {
  event.preventDefault();
  try {
    const room = await request('/chats', { listingId: listings.value });
    if (me) await refresh(room.id);
  } catch (error) { report(error); }
};
$('#refresh').onclick = () => refresh().catch(report);
chats.onchange = () => selectChat(chats.value).catch(report);
$('#leave').onclick = logout;
$('#send').onsubmit = async event => {
  event.preventDefault();
  const id = current;
  const text = $('#text').value.trim();
  if (!text || !id || !socket.connected) return;
  $('#send button').disabled = true;
  try {
    const saved = await request('/chats/' + id + '/messages', { text });
    if (current === id) {
      messages.set(saved.id, saved);
      render();
      if ($('#text').value.trim() === text) $('#text').value = '';
    }
  } catch (error) { report(error); }
  finally { if (current === id) $('#send button').disabled = !socket.connected; }
};
