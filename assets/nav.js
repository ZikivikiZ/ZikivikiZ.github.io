(function () {
	if (window.__dshNavInit) return;
	window.__dshNavInit = true;
	if (!window.fetch || !window.history || !history.pushState) return;

	var SELECTOR = '.page-content .wrapper';

	function isEligible(a) {
		if (!a || !a.href) return false;
		if (a.target && a.target !== '_self') return false;
		if (a.hasAttribute('download')) return false;
		var url;
		try { url = new URL(a.href, location.href); } catch (error) { return false; }
		if (url.origin !== location.origin) return false;
		if (url.pathname.indexOf('/assets/') === 0) return false;
		if (url.pathname === location.pathname && url.search === location.search && url.hash) return false;
		return true;
	}

	var loading = false;

	function runScripts(root) {
		Array.prototype.slice.call(root.querySelectorAll('script')).forEach(function (old) {
			var script = document.createElement('script');
			for (var i = 0; i < old.attributes.length; i++) {
				script.setAttribute(old.attributes[i].name, old.attributes[i].value);
			}
			script.textContent = old.textContent;
			old.parentNode.replaceChild(script, old);
		});
	}

	function swap(url, push) {
		if (loading) return;
		loading = true;
		var fallback = function () { location.href = url; };
		fetch(url, { headers: { 'X-PJAX': '1' } })
			.then(function (res) {
				if (!res.ok) throw new Error('status');
				return res.text();
			})
			.then(function (html) {
				var doc = new DOMParser().parseFromString(html, 'text/html');
				var next = doc.querySelector(SELECTOR);
				var cur = document.querySelector(SELECTOR);
				if (!next || !cur) throw new Error('no content');
				cur.innerHTML = next.innerHTML;
				runScripts(cur);
				if (!document.getElementById('comments') && window.__dshCommentsCleanup) {
					try { window.__dshCommentsCleanup(); } catch (error) {}
					window.__dshCommentsCleanup = null;
				}
				if (!document.getElementById('read-progress') && window.__dshReadCleanup) {
					try { window.__dshReadCleanup(); } catch (error) {}
					window.__dshReadCleanup = null;
				}
				if (doc.title) document.title = doc.title;
				if (push) history.pushState({ pjax: true }, '', url);
				var hash = '';
				try { hash = new URL(url, location.href).hash; } catch (error) {}
				if (hash) {
					var target = document.getElementById(hash.slice(1));
					if (target) target.scrollIntoView();
					else window.scrollTo(0, 0);
				} else {
					window.scrollTo(0, 0);
				}
				document.dispatchEvent(new CustomEvent('pjax:done', { detail: { url: url } }));
			})
			.catch(fallback)
			.then(function () { loading = false; });
	}

	document.addEventListener('click', function (event) {
		if (event.defaultPrevented) return;
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		var a = event.target && event.target.closest ? event.target.closest('a') : null;
		if (!a || !isEligible(a)) return;
		event.preventDefault();
		var same = false;
		try {
			var u = new URL(a.href, location.href);
			same = u.pathname === location.pathname && u.search === location.search;
		} catch (error) {}
		swap(a.href, !same);
	});

	window.addEventListener('popstate', function () {
		swap(location.href, false);
	});
})();
