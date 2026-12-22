(function () {
	var audio = document.getElementById('music-audio');
	var box = document.getElementById('music-box');
	if (!audio || !box) return;

	var bar = document.getElementById('music-bar');
	var barTitle = document.getElementById('music-bar-title');
	var barToggle = document.getElementById('music-bar-toggle');
	var barPrev = document.getElementById('music-bar-prev');
	var barNext = document.getElementById('music-bar-next');
	var seek = document.getElementById('music-bar-seek');
	var timeEl = document.getElementById('music-bar-time');
	var closeBtn = document.getElementById('music-bar-close');

	var lists = Array.prototype.slice.call(box.querySelectorAll('.pl')).map(function (el) {
		var pl = {
			el: el,
			head: el.querySelector('.pl-head'),
			body: el.querySelector('.pl-body'),
			shuffleBtn: el.querySelector('.pl-shuffle'),
			shuffle: false,
			open: false,
		};
		if (pl.head) {
			pl.head.addEventListener('click', function () { toggleList(pl); });
		}
		if (pl.shuffleBtn) {
			pl.shuffleBtn.addEventListener('click', function (event) {
				event.stopPropagation();
				toggleShuffle(pl);
			});
		}
		return pl;
	});

	var current = { row: null, pl: null };
	var seeking = false;

	function fmt(sec) {
		if (!isFinite(sec) || sec < 0) sec = 0;
		var m = Math.floor(sec / 60);
		var s = Math.floor(sec % 60);
		return m + ':' + (s < 10 ? '0' : '') + s;
	}

	function rowsOf(pl) {
		return pl && pl.body ? Array.prototype.slice.call(pl.body.querySelectorAll('.music-row')) : [];
	}

	function rowMeta(row) {
		return {
			src: row.getAttribute('data-src') || '',
			title: row.getAttribute('data-title') || '',
			artist: row.getAttribute('data-artist') || '',
		};
	}

	function setPlayingUI(playing) {
		barToggle.classList.toggle('is-playing', playing);
		if (current.row) {
			current.row.classList.toggle('is-playing', playing);
			var btn = current.row.querySelector('.music-play');
			if (btn) btn.classList.toggle('is-playing', playing);
		}
	}

	function setCurrent(row, pl) {
		if (current.row && current.row !== row) {
			current.row.classList.remove('active', 'is-playing');
			var oldBtn = current.row.querySelector('.music-play');
			if (oldBtn) oldBtn.classList.remove('is-playing');
		}
		current.row = row;
		current.pl = pl;
		if (row) {
			var meta = rowMeta(row);
			row.classList.add('active');
			barTitle.textContent = meta.title + (meta.artist ? ' — ' + meta.artist : '');
		}
		bar.hidden = !row;
	}

	function playRow(row, pl) {
		var meta = rowMeta(row);
		if (!meta.src) return;
		setCurrent(row, pl);
		audio.src = meta.src;
		audio.load();
		var p = audio.play();
		if (p && p.catch) p.catch(function () { setPlayingUI(false); });
		setPlayingUI(true);
	}

	function togglePlay() {
		if (!current.row) {
			if (lists.length) {
				var first = rowsOf(lists[0])[0];
				if (first) playRow(first, lists[0]);
			}
			return;
		}
		if (audio.paused) {
			audio.play().then(function () { setPlayingUI(true); }).catch(function () {});
		} else {
			audio.pause();
			setPlayingUI(false);
		}
	}

	function step(dir) {
		if (!current.row || !current.pl) return;
		var rows = rowsOf(current.pl);
		if (!rows.length) return;
		var idx = rows.indexOf(current.row);
		if (current.pl.shuffle && rows.length > 1) {
			var next = idx;
			while (next === idx) next = Math.floor(Math.random() * rows.length);
			playRow(rows[next], current.pl);
			return;
		}
		var target = idx + dir;
		if (target < 0 || target >= rows.length) return; /* 歌单之间不串着播 */
		playRow(rows[target], current.pl);
	}

	function toggleList(pl) {
		pl.open = !pl.open;
		if (pl.body) pl.body.hidden = !pl.open;
		pl.el.classList.toggle('open', pl.open);
		if (pl.head) pl.head.setAttribute('aria-expanded', pl.open ? 'true' : 'false');
	}

	function toggleShuffle(pl) {
		pl.shuffle = !pl.shuffle;
		if (pl.shuffleBtn) {
			pl.shuffleBtn.setAttribute('aria-pressed', pl.shuffle ? 'true' : 'false');
			pl.shuffleBtn.classList.toggle('on', pl.shuffle);
		}
		if (pl.shuffle && !current.row && pl.body) {
			var rows = rowsOf(pl);
			if (rows.length) playRow(rows[Math.floor(Math.random() * rows.length)], pl);
		}
	}

	lists.forEach(function (pl) {
		if (!pl.body) return;
		var rows = rowsOf(pl);
		rows.forEach(function (row) {
			var playBtn = row.querySelector('.music-play');
			if (playBtn) {
				playBtn.addEventListener('click', function (event) {
					event.stopPropagation();
					if (current.row === row && !audio.paused) {
						audio.pause();
						setPlayingUI(false);
					} else if (current.row === row && audio.paused) {
						audio.play().then(function () { setPlayingUI(true); }).catch(function () {});
					} else {
						playRow(row, pl);
					}
				});
			}

			var up = row.querySelector('.music-up');
			var down = row.querySelector('.music-down');
			if (up) {
				up.addEventListener('click', function (event) {
					event.stopPropagation();
					moveRow(pl, row, -1);
				});
			}
			if (down) {
				down.addEventListener('click', function (event) {
					event.stopPropagation();
					moveRow(pl, row, 1);
				});
			}
		});
	});

	function moveRow(pl, row, dir) {
		var rows = rowsOf(pl);
		var idx = rows.indexOf(row);
		var target = idx + dir;
		if (idx < 0 || target < 0 || target >= rows.length) return;
		var anchor = rows[target];
		if (dir < 0) pl.body.insertBefore(row, anchor);
		else pl.body.insertBefore(anchor, row);
		renumber(pl);
	}

	function renumber(pl) {
		rowsOf(pl).forEach(function (row, i) {
			var n = row.querySelector('.music-idx');
			if (n) n.textContent = String(i + 1);
		});
	}

	barToggle.addEventListener('click', togglePlay);
	barPrev.addEventListener('click', function () { step(-1); });
	barNext.addEventListener('click', function () { step(1); });
	closeBtn.addEventListener('click', function () {
		audio.pause();
		audio.removeAttribute('src');
		audio.load();
		setCurrent(null, null);
		setPlayingUI(false);
	});

	audio.addEventListener('play', function () { setPlayingUI(true); });
	audio.addEventListener('pause', function () { setPlayingUI(false); });
	audio.addEventListener('ended', function () {
		if (!current.row || !current.pl) return;
		var rows = rowsOf(current.pl);
		if (current.pl.shuffle) {
			if (rows.length > 1) {
				var idx = rows.indexOf(current.row);
				var next = idx;
				while (next === idx) next = Math.floor(Math.random() * rows.length);
				playRow(rows[next], current.pl);
			} else setPlayingUI(false);
			return;
		}
		var i = rows.indexOf(current.row);
		if (i >= 0 && i + 1 < rows.length) playRow(rows[i + 1], current.pl);
		else setPlayingUI(false); /* 到歌单末尾就停，不串到下一个歌单 */
	});
	audio.addEventListener('loadedmetadata', updateTime);
	audio.addEventListener('timeupdate', function () {
		if (!seeking) seek.value = audio.currentTime;
		updateTime();
	});
	audio.addEventListener('error', function () {
		barTitle.textContent = '无法播放：' + (current.row ? rowMeta(current.row).title : '');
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
})();
