(function () {
	if (window.__dshMusicInit) return;
	window.__dshMusicInit = true;

	var audio = document.getElementById('music-audio');
	var bar = document.getElementById('music-bar');
	if (!audio || !bar) return;

	var barTitle = document.getElementById('music-bar-title');
	var barToggle = document.getElementById('music-bar-toggle');
	var barPrev = document.getElementById('music-bar-prev');
	var barNext = document.getElementById('music-bar-next');
	var seek = document.getElementById('music-bar-seek');
	var timeEl = document.getElementById('music-bar-time');
	var closeBtn = document.getElementById('music-bar-close');

	var lists = [];
	var openState = {};
	var shuffleState = {};
	var current = null; /* { src, title, artist, pl } */
	var seeking = false;

	function fmt(sec) {
		if (!isFinite(sec) || sec < 0) sec = 0;
		var m = Math.floor(sec / 60);
		var s = Math.floor(sec % 60);
		return m + ':' + (s < 10 ? '0' : '') + s;
	}

	function metaOf(row) {
		return {
			src: row.getAttribute('data-src') || '',
			title: row.getAttribute('data-title') || '',
			artist: row.getAttribute('data-artist') || '',
		};
	}

	function rowsOf(plIndex) {
		var pl = lists[plIndex];
		if (!pl || !pl.body) return [];
		return Array.prototype.slice.call(pl.body.querySelectorAll('.music-row'));
	}

	function rowOfSrc(src) {
		for (var i = 0; i < lists.length; i++) {
			var rows = rowsOf(i);
			for (var j = 0; j < rows.length; j++) {
				if ((rows[j].getAttribute('data-src') || '') === src) return rows[j];
			}
		}
		return null;
	}

	function setPlayingUI(playing) {
		barToggle.classList.toggle('is-playing', playing);
		if (current) {
			var row = rowOfSrc(current.src);
			if (row) {
				row.classList.toggle('is-playing', playing);
				var btn = row.querySelector('.music-play');
				if (btn) btn.classList.toggle('is-playing', playing);
			}
		}
	}

	function markActive() {
		lists.forEach(function (pl) {
			if (!pl.body) return;
			Array.prototype.slice.call(pl.body.querySelectorAll('.music-row')).forEach(function (row) {
				var on = current && (row.getAttribute('data-src') || '') === current.src;
				row.classList.toggle('active', !!on);
				var btn = row.querySelector('.music-play');
				if (btn) btn.classList.toggle('is-playing', !!on && !audio.paused);
			});
		});
		if (current) barTitle.textContent = current.title + (current.artist ? ' — ' + current.artist : '');
		bar.hidden = !current;
	}

	function playRow(row, plIndex) {
		if (!row) return;
		var meta = metaOf(row);
		if (!meta.src) return;
		current = { src: meta.src, title: meta.title, artist: meta.artist, pl: plIndex };
		audio.src = meta.src;
		audio.load();
		var p = audio.play();
		if (p && p.catch) p.catch(function () { setPlayingUI(false); });
		markActive();
		setPlayingUI(true);
	}

	function playSrc(src, title, artist, plIndex) {
		var row = rowOfSrc(src);
		if (row) { playRow(row, plIndex); return; }
		current = { src: src, title: title || '', artist: artist || '', pl: plIndex };
		audio.src = src;
		audio.load();
		var p = audio.play();
		if (p && p.catch) p.catch(function () { setPlayingUI(false); });
		markActive();
		setPlayingUI(true);
	}

	function playFirst() {
		if (!lists.length) return;
		playRow(rowsOf(0)[0], 0);
	}

	function togglePlay() {
		if (!current) { playFirst(); return; }
		if (audio.paused) {
			audio.play().then(function () { setPlayingUI(true); }).catch(function () {});
		} else {
			audio.pause();
			setPlayingUI(false);
		}
	}

	function step(dir) {
		if (!current) return;
		var plIndex = current.pl;
		var rows = rowsOf(plIndex);
		if (!rows.length) return;
		var idx = -1;
		for (var i = 0; i < rows.length; i++) {
			if ((rows[i].getAttribute('data-src') || '') === current.src) { idx = i; break; }
		}
		var shuffle = lists[plIndex] && lists[plIndex].shuffle;
		if (shuffle && rows.length > 1) {
			var next = idx;
			while (next === idx) next = Math.floor(Math.random() * rows.length);
			playRow(rows[next], plIndex);
			return;
		}
		var target = idx + dir;
		if (target < 0 || target >= rows.length) return;
		playRow(rows[target], plIndex);
	}

	function toggleShuffle(plIndex) {
		var pl = lists[plIndex];
		if (!pl) return;
		pl.shuffle = !pl.shuffle;
		shuffleState[pl.name] = pl.shuffle;
		if (pl.shuffleBtn) {
			pl.shuffleBtn.setAttribute('aria-pressed', pl.shuffle ? 'true' : 'false');
			pl.shuffleBtn.classList.toggle('on', pl.shuffle);
		}
		if (pl.shuffle && !current) {
			var rows = rowsOf(plIndex);
			if (rows.length) playRow(rows[Math.floor(Math.random() * rows.length)], plIndex);
		}
	}

	function moveRow(plIndex, row, dir) {
		var pl = lists[plIndex];
		if (!pl || !pl.body) return;
		var rows = rowsOf(plIndex);
		var idx = rows.indexOf(row);
		var target = idx + dir;
		if (idx < 0 || target < 0 || target >= rows.length) return;
		if (dir < 0) pl.body.insertBefore(row, rows[target]);
		else pl.body.insertBefore(rows[target], row);
		rowsOf(plIndex).forEach(function (r, i) {
			var n = r.querySelector('.music-idx');
			if (n) n.textContent = String(i + 1);
		});
	}

	function bindNote(pl) {
		if (!pl.head || !pl.body) return;
		var key = '__note';
		if (openState[key]) {
			pl.body.hidden = false;
			pl.el.classList.add('open');
			pl.head.setAttribute('aria-expanded', 'true');
		}
		pl.head.addEventListener('click', function () {
			var open = pl.body.hidden;
			pl.body.hidden = !open;
			pl.el.classList.toggle('open', open);
			pl.head.setAttribute('aria-expanded', open ? 'true' : 'false');
			openState[key] = open;
		});
	}

	function bindPlaylist(el, index) {
		var nameEl = el.querySelector('.pl-name');
		var name = nameEl ? nameEl.textContent.trim() : ('歌单' + index);
		var pl = {
			el: el,
			name: name,
			head: el.querySelector('.pl-head'),
			body: el.querySelector('.pl-body'),
			shuffleBtn: el.querySelector('.pl-shuffle'),
			shuffle: !!shuffleState[name],
		};
		if (pl.shuffleBtn) {
			pl.shuffleBtn.setAttribute('aria-pressed', pl.shuffle ? 'true' : 'false');
			pl.shuffleBtn.classList.toggle('on', pl.shuffle);
			pl.shuffleBtn.addEventListener('click', function (event) {
				event.stopPropagation();
				toggleShuffle(index);
			});
		}
		if (pl.head && pl.body) {
			if (openState[name]) {
				pl.body.hidden = false;
				pl.el.classList.add('open');
				pl.head.setAttribute('aria-expanded', 'true');
			}
			pl.head.addEventListener('click', function () {
				var open = pl.body.hidden;
				pl.body.hidden = !open;
				pl.el.classList.toggle('open', open);
				pl.head.setAttribute('aria-expanded', open ? 'true' : 'false');
				openState[name] = open;
			});
		}
		lists[index] = pl;
		bindRows(pl, index);
	}

	function bindRows(pl, index) {
		if (!pl.body) return;
		Array.prototype.slice.call(pl.body.querySelectorAll('.music-row')).forEach(function (row) {
			var playBtn = row.querySelector('.music-play');
			if (playBtn) {
				playBtn.addEventListener('click', function (event) {
					event.stopPropagation();
					var same = current && (row.getAttribute('data-src') || '') === current.src;
					if (same && !audio.paused) {
						audio.pause();
						setPlayingUI(false);
					} else if (same && audio.paused) {
						audio.play().then(function () { setPlayingUI(true); }).catch(function () {});
					} else {
						playRow(row, index);
					}
				});
			}
			var up = row.querySelector('.music-up');
			var down = row.querySelector('.music-down');
			if (up) up.addEventListener('click', function (event) { event.stopPropagation(); moveRow(index, row, -1); });
			if (down) down.addEventListener('click', function (event) { event.stopPropagation(); moveRow(index, row, 1); });
		});
	}

	function bind() {
		var box = document.getElementById('music-box');
		if (!box) return;
		lists = [];
		/* 说明（和歌单一样折叠） */
		var note = box.querySelector('.pl-note');
		if (note) bindNote({ el: note, head: note.querySelector('.pl-head'), body: note.querySelector('.pl-body') });
		/* 歌单 */
		var plEls = Array.prototype.slice.call(box.querySelectorAll('.pl[data-pl]'));
		plEls.forEach(function (el, i) { bindPlaylist(el, i); });
		markActive();
	}

	barToggle.addEventListener('click', togglePlay);
	barPrev.addEventListener('click', function () { step(-1); });
	barNext.addEventListener('click', function () { step(1); });
	closeBtn.addEventListener('click', function () {
		audio.pause();
		audio.removeAttribute('src');
		audio.load();
		current = null;
		markActive();
		setPlayingUI(false);
	});

	audio.addEventListener('play', function () { setPlayingUI(true); markActive(); });
	audio.addEventListener('pause', function () { setPlayingUI(false); });
	audio.addEventListener('ended', function () {
		if (!current) return;
		var rows = rowsOf(current.pl);
		var pl = lists[current.pl];
		if (pl && pl.shuffle) {
			if (rows.length > 1) {
				var idx = -1;
				for (var i = 0; i < rows.length; i++) if ((rows[i].getAttribute('data-src') || '') === current.src) { idx = i; break; }
				var next = idx;
				while (next === idx) next = Math.floor(Math.random() * rows.length);
				playRow(rows[next], current.pl);
			} else setPlayingUI(false);
			return;
		}
		var cur = -1;
		for (var j = 0; j < rows.length; j++) if ((rows[j].getAttribute('data-src') || '') === current.src) { cur = j; break; }
		if (cur >= 0 && cur + 1 < rows.length) playRow(rows[cur + 1], current.pl);
		else setPlayingUI(false);
	});
	audio.addEventListener('loadedmetadata', updateTime);
	audio.addEventListener('timeupdate', function () {
		if (!seeking) seek.value = audio.currentTime;
		updateTime();
	});
	audio.addEventListener('error', function () {
		barTitle.textContent = '无法播放：' + (current ? current.title : '');
		setPlayingUI(false);
	});

	function updateTime() {
		seek.max = isFinite(audio.duration) ? audio.duration : 0;
		timeEl.textContent = fmt(audio.currentTime) + ' / ' + fmt(audio.duration);
	}

	seek.addEventListener('input', function () { seeking = true; });
	seek.addEventListener('change', function () {
		seeking = false;
		if (isFinite(audio.duration)) audio.currentTime = Number(seek.value) || 0;
	});

	bind();
	document.addEventListener('pjax:done', function () { bind(); });
})();
