(function () {
	var audio = document.getElementById('music-audio');
	var box = document.getElementById('music-box');
	if (!audio || !box) return;

	var rows = Array.prototype.slice.call(box.querySelectorAll('.music-row'));
	if (!rows.length) return;

	var bar = document.getElementById('music-bar');
	var barTitle = document.getElementById('music-bar-title');
	var barToggle = document.getElementById('music-bar-toggle');
	var barPrev = document.getElementById('music-bar-prev');
	var barNext = document.getElementById('music-bar-next');
	var seek = document.getElementById('music-bar-seek');
	var timeEl = document.getElementById('music-bar-time');
	var closeBtn = document.getElementById('music-bar-close');

	var tracks = rows.map(function (row) {
		return {
			src: row.getAttribute('data-src') || '',
			title: row.getAttribute('data-title') || '',
			artist: row.getAttribute('data-artist') || '',
			row: row,
			btn: row.querySelector('.music-play'),
		};
	});

	var current = -1;
	var seeking = false;

	function fmt(sec) {
		if (!isFinite(sec) || sec < 0) sec = 0;
		var m = Math.floor(sec / 60);
		var s = Math.floor(sec % 60);
		return m + ':' + (s < 10 ? '0' : '') + s;
	}

	function setPlayingUI(playing) {
		barToggle.classList.toggle('is-playing', playing);
		if (current >= 0 && tracks[current]) {
			tracks[current].row.classList.toggle('is-playing', playing);
			tracks[current].btn.classList.toggle('is-playing', playing);
		}
	}

	function setCurrent(i) {
		if (current >= 0 && tracks[current]) {
			tracks[current].row.classList.remove('active', 'is-playing');
			tracks[current].btn.classList.remove('is-playing');
		}
		current = i;
		if (current >= 0) {
			var t = tracks[current];
			t.row.classList.add('active');
			barTitle.textContent = t.title + (t.artist ? ' — ' + t.artist : '');
		}
		bar.hidden = current < 0;
	}

	function playIndex(i) {
		if (i < 0 || i >= tracks.length) return;
		var t = tracks[i];
		if (!t.src) return;
		setCurrent(i);
		audio.src = t.src;
		audio.load();
		var p = audio.play();
		if (p && p.catch) p.catch(function () { setPlayingUI(false); });
		setPlayingUI(true);
	}

	function togglePlay() {
		if (current < 0) { playIndex(0); return; }
		if (audio.paused) {
			audio.play().then(function () { setPlayingUI(true); }).catch(function () {});
		} else {
			audio.pause();
			setPlayingUI(false);
		}
	}

	rows.forEach(function (row, idx) {
		var btn = row.querySelector('.music-play');
		if (!btn) return;
		btn.addEventListener('click', function (event) {
			event.stopPropagation();
			var i = parseInt(row.getAttribute('data-index'), 10);
			if (isNaN(i)) i = idx;
			if (i === current && !audio.paused) {
				audio.pause();
				setPlayingUI(false);
			} else if (i === current && audio.paused) {
				audio.play().then(function () { setPlayingUI(true); }).catch(function () {});
			} else {
				playIndex(i);
			}
		});
	});

	barToggle.addEventListener('click', togglePlay);
	barPrev.addEventListener('click', function () {
		if (current < 0) return;
		playIndex((current - 1 + tracks.length) % tracks.length);
	});
	barNext.addEventListener('click', function () {
		if (current < 0) return;
		playIndex((current + 1) % tracks.length);
	});
	closeBtn.addEventListener('click', function () {
		audio.pause();
		audio.removeAttribute('src');
		audio.load();
		setCurrent(-1);
		setPlayingUI(false);
	});

	audio.addEventListener('play', function () { setPlayingUI(true); });
	audio.addEventListener('pause', function () { setPlayingUI(false); });
	audio.addEventListener('ended', function () {
		if (current < 0) return;
		if (tracks.length <= 1) { setPlayingUI(false); return; }
		playIndex((current + 1) % tracks.length);
	});
	audio.addEventListener('loadedmetadata', updateTime);
	audio.addEventListener('timeupdate', function () {
		if (!seeking) seek.value = audio.currentTime;
		updateTime();
	});
	audio.addEventListener('error', function () {
		barTitle.textContent = '无法播放：' + (current >= 0 ? tracks[current].title : '');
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
